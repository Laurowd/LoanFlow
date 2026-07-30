/// <reference types="cypress" />

import { admin, apiUrl, customer, response } from '../support/test-data'

const demoCredentials = {
  user: { email: 'cliente@loanflow.demo', password: 'ClienteDemo123' },
  admin: { email: 'admin@loanflow.demo', password: 'AdminDemo123' },
}

describe('Autenticação e proteção de rotas', () => {
  beforeEach(() => {
    cy.clearLocalStorage()
    cy.mockApiPreflight()
  })

  it('redireciona visitantes para o login e preserva o destino original', () => {
    cy.visit('/app/loans')

    cy.location('pathname').should('eq', '/login')
    cy.location('search').should('eq', '?redirect=/app/loans')
    cy.contains('h2', 'Entrar na conta').should('be.visible')
  })

  it('descarta um token expirado, preserva o destino e não entra em loop no login', () => {
    let profileCalls = 0

    cy.intercept('GET', `${apiUrl}/me`, (request) => {
      profileCalls += 1
      request.reply({
        statusCode: 401,
        body: { message: 'Invalid token', code: 'TOKEN_INVALID' },
      })
    }).as('getProfile')

    cy.visit('/app/loans', {
      onBeforeLoad(window) {
        window.localStorage.setItem(
          'loanflow.auth',
          JSON.stringify({
            token: 'expired-token',
            user: customer,
          }),
        )
      },
    })

    cy.wait('@getProfile')
    cy.location('pathname').should('eq', '/login')
    cy.location('search').should('eq', '?redirect=/app/loans')
    cy.contains('h2', 'Entrar na conta').should('be.visible')
    cy.window().its('localStorage').invoke('getItem', 'loanflow.auth').should('be.null')
    cy.then(() => expect(profileCalls).to.equal(1))
  })

  it('revalida uma sessão restaurada uma única vez antes de abrir o painel', () => {
    let profileCalls = 0

    cy.intercept('GET', `${apiUrl}/me`, (request) => {
      profileCalls += 1
      request.reply(response({ user: customer }))
    }).as('getProfile')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.visit('/app', {
      onBeforeLoad(window) {
        window.localStorage.setItem(
          'loanflow.auth',
          JSON.stringify({
            token: 'restored-token',
            user: customer,
          }),
        )
      },
    })

    cy.wait(['@getProfile', '@getLoans'])
    cy.location('pathname').should('eq', '/app')
    cy.contains('h1', 'Olá, Cliente').should('be.visible')
    cy.then(() => expect(profileCalls).to.equal(1))
    cy.window().then((window) => {
      const session = JSON.parse(String(window.localStorage.getItem('loanflow.auth')))

      expect(session.user).to.deep.equal({
        id: customer.id,
        name: customer.name,
        email: customer.email,
        role: customer.role,
      })
      expect(session.user).not.to.have.any.keys('cpf', 'monthly_income', 'credit_score')
    })
  })

  it('sincroniza a identidade e o token quando outra aba troca de conta', () => {
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')
    cy.visitAs('/app/loans', customer, 'customer-token')
    cy.wait('@getLoans')

    cy.intercept('GET', `${apiUrl}/me`, response({ user: admin })).as('externalProfile')
    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans: [] })).as('getAdminLoans')

    cy.window().then((window) => {
      const previousSession = window.localStorage.getItem('loanflow.auth')
      const externalSession = JSON.stringify({ token: 'external-admin-token', user: admin })

      window.localStorage.setItem('loanflow.auth', externalSession)
      window.dispatchEvent(
        new window.StorageEvent('storage', {
          key: 'loanflow.auth',
          oldValue: previousSession,
          newValue: externalSession,
          storageArea: window.localStorage,
        }),
      )
    })

    cy.wait('@externalProfile')
      .its('request.headers.authorization')
      .should('eq', 'Bearer external-admin-token')
    cy.wait('@getAdminLoans')
      .its('request.headers.authorization')
      .should('eq', 'Bearer external-admin-token')
    cy.location('pathname').should('eq', '/admin')
    cy.contains('h1', 'Mesa de crédito').should('be.visible')
    cy.contains('.profile-chip', admin.name).should('be.visible')
  })

  it('não deixa um 401 atrasado da sessão anterior apagar a conta atual', () => {
    let oldRequestStarted = false

    cy.intercept('GET', `${apiUrl}/loans/my?*`, (request) => {
      oldRequestStarted = true
      request.reply({
        ...response({ message: 'Invalid token', code: 'TOKEN_INVALID' }, 401),
        delay: 600,
      })
    }).as('oldLoans')

    cy.visitAs('/app/loans', customer, 'old-customer-token')
    cy.wrap(null).should(() => expect(oldRequestStarted).to.equal(true))

    cy.intercept('GET', `${apiUrl}/me`, response({ user: admin })).as('newProfile')
    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans: [] })).as('getAdminLoans')

    cy.window().then((window) => {
      const previousSession = window.localStorage.getItem('loanflow.auth')
      const nextSession = JSON.stringify({ token: 'new-admin-token', user: admin })

      window.localStorage.setItem('loanflow.auth', nextSession)
      window.dispatchEvent(
        new window.StorageEvent('storage', {
          key: 'loanflow.auth',
          oldValue: previousSession,
          newValue: nextSession,
          storageArea: window.localStorage,
        }),
      )
    })

    cy.wait(['@newProfile', '@getAdminLoans', '@oldLoans'])
    cy.location('pathname').should('eq', '/admin')
    cy.contains('h1', 'Mesa de crédito').should('be.visible')
    cy.window()
      .its('localStorage')
      .invoke('getItem', 'loanflow.auth')
      .should('contain', 'new-admin-token')
  })

  it('remove a tela administrativa quando o papel muda usando o mesmo token', () => {
    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans: [] })).as('getAdminLoans')
    cy.visitAs('/admin', admin, 'shared-role-token')
    cy.wait('@getAdminLoans')

    cy.intercept('GET', `${apiUrl}/me`, response({ user: customer })).as('customerProfile')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.window().then((window) => {
      const previousSession = window.localStorage.getItem('loanflow.auth')
      const downgradedSession = JSON.stringify({ token: 'shared-role-token', user: customer })

      window.localStorage.setItem('loanflow.auth', downgradedSession)
      window.dispatchEvent(
        new window.StorageEvent('storage', {
          key: 'loanflow.auth',
          oldValue: previousSession,
          newValue: downgradedSession,
          storageArea: window.localStorage,
        }),
      )
    })

    cy.wait(['@customerProfile', '@getLoans'])
    cy.location('pathname').should('eq', '/app')
    cy.contains('h1', 'Olá, Cliente').should('be.visible')
    cy.contains('h1', 'Mesa de crédito').should('not.exist')
  })

  it('redireciona administradores para a operação em vez de abrir rotas exclusivas do cliente', () => {
    let clientCalls = 0

    cy.intercept('GET', `${apiUrl}/loans/my?*`, (request) => {
      clientCalls += 1
      request.reply(response({ loans: [] }))
    })
    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans: [] })).as('getAdminLoans')

    cy.visitAs('/app', admin)
    cy.wait('@getAdminLoans')

    cy.location('pathname').should('eq', '/admin')
    cy.contains('h1', 'Mesa de crédito').should('be.visible')
    cy.contains('Ver como cliente').should('not.exist')
    cy.then(() => expect(clientCalls).to.equal(0))
  })

  it('autentica o cliente, restaura o destino e envia o token nas chamadas seguintes', () => {
    cy.intercept(
      'POST',
      `${apiUrl}/auth/login`,
      response({ token: 'cypress-token', user: customer }),
    ).as('login')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.visit('/app/loans')
    cy.get('input[type="email"]').type(customer.email)
    cy.get('input[type="password"]').type('LoanFlow123')
    cy.contains('button', 'Entrar').click()

    cy.wait('@login').its('request.body').should('deep.equal', {
      email: customer.email,
      password: 'LoanFlow123',
    })
    cy.wait('@getLoans').its('request.headers.authorization').should('eq', 'Bearer cypress-token')
    cy.location('pathname').should('eq', '/app/loans')
    cy.contains('h1', 'Meus empréstimos').should('be.visible')
    cy.window()
      .its('localStorage')
      .invoke('getItem', 'loanflow.auth')
      .should('contain', 'cypress-token')
  })

  it('mantém o formulário disponível após uma credencial inválida', () => {
    cy.intercept('POST', `${apiUrl}/auth/login`, {
      statusCode: 401,
      body: { message: 'Invalid credentials', code: 'INVALID_CREDENTIALS' },
    }).as('login')

    cy.visit('/login')
    cy.get('input[type="email"]').type(customer.email)
    cy.get('input[type="password"]').type('senha-errada')
    cy.contains('button', 'Entrar').click()

    cy.wait('@login')
    cy.contains('.form-error', 'E-mail ou senha incorretos.').should('be.visible')
    cy.contains('button', 'Entrar').should('not.be.disabled')
    cy.location('pathname').should('eq', '/login')
  })

  it('entra como cliente demo pelo fluxo normal e bloqueia os outros controles durante o loading', () => {
    const demoUser = { ...customer, name: 'Cliente Demo', email: demoCredentials.user.email }

    cy.intercept('POST', `${apiUrl}/auth/login`, (request) => {
      request.reply({ ...response({ token: 'demo-user-token', user: demoUser }), delay: 250 })
    }).as('demoLogin')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.visit('/login')
    cy.get('[data-cy="demo-user-login"]').click().should('have.attr', 'aria-busy', 'true')
    cy.get('[data-cy="demo-admin-login"]').should('be.disabled')
    cy.get('[data-cy="email-input"]')
      .should('be.disabled')
      .and('have.value', demoCredentials.user.email)
    cy.wait('@demoLogin').its('request.body').should('deep.equal', demoCredentials.user)
    cy.wait('@getLoans')

    cy.location('pathname').should('eq', '/app')
    cy.contains('h1', 'Olá, Cliente').should('be.visible')
  })

  it('entra como administrador demo e abre o backoffice', () => {
    const demoAdmin = { ...admin, name: 'Administrador Demo', email: demoCredentials.admin.email }

    cy.intercept(
      'POST',
      `${apiUrl}/auth/login`,
      response({ token: 'demo-admin-token', user: demoAdmin }),
    ).as('demoLogin')
    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans: [] })).as('getAdminLoans')

    cy.visit('/login')
    cy.get('[data-cy="demo-admin-login"]').click()
    cy.wait('@demoLogin').its('request.body').should('deep.equal', demoCredentials.admin)
    cy.wait('@getAdminLoans')

    cy.location('pathname').should('eq', '/admin')
    cy.contains('h1', 'Mesa de crédito').should('be.visible')
  })

  it('exibe falha do acesso demo e libera uma nova tentativa', () => {
    cy.intercept('POST', `${apiUrl}/auth/login`, {
      statusCode: 401,
      body: { message: 'Invalid credentials', code: 'INVALID_CREDENTIALS' },
    }).as('demoLogin')

    cy.visit('/login')
    cy.get('[data-cy="demo-user-login"]').click()
    cy.wait('@demoLogin')

    cy.contains('.form-error', 'E-mail ou senha incorretos.').should('be.visible')
    cy.get('[data-cy="demo-user-login"]').should('not.be.disabled')
    cy.get('[data-cy="demo-admin-login"]').should('not.be.disabled')
  })

  it('apresenta uma autenticação compacta e permite revelar a senha no celular', () => {
    cy.viewport(612, 915)
    cy.visit('/login')

    cy.get('.auth-mobile-header').should('be.visible').and('contain', 'LoanFlow')
    cy.get('.auth-story').should('not.be.visible')
    cy.get('.auth-form-panel').should('be.visible')

    cy.contains('label', 'Senha').find('input').should('have.attr', 'type', 'password')
    cy.get('button[aria-label="Mostrar senha"]').click()
    cy.contains('label', 'Senha').find('input').should('have.attr', 'type', 'text')
  })

  it('ocupa a largura disponível sem criar rolagem horizontal', () => {
    cy.viewport(1920, 1080)
    cy.visit('/login')

    cy.get('.auth-layout').then(($layout) => {
      expect(Math.round($layout[0].getBoundingClientRect().width)).to.equal(1920)
    })
    cy.document().then((document) => {
      expect(document.documentElement.scrollWidth).to.be.at.most(1920)
    })

    cy.viewport(360, 800)
    cy.get('.auth-mobile-header').should('be.visible')
    cy.get('.auth-story').should('not.be.visible')
    cy.get('.auth-form-panel').should('be.visible')
    cy.document().then((document) => {
      expect(document.documentElement.scrollWidth).to.be.at.most(360)
    })
  })

  it('abre e fecha a navegação protegida como drawer no celular', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] }))

    cy.visitAs('/app/loans', customer)
    cy.get('button[aria-label="Abrir menu principal"]').click()
    cy.get('#app-navigation').should('have.class', 'sidebar--open')
    cy.get('#app-navigation')
      .should('have.attr', 'role', 'dialog')
      .and('have.attr', 'aria-modal', 'true')
    cy.get('#main-content').should('have.attr', 'inert')
    cy.focused().should('have.attr', 'aria-label', 'Fechar menu')
    cy.contains('#app-navigation a', 'Simular crédito').should('be.visible')
    cy.contains('#app-navigation button', 'Sair da conta')
      .focus()
      .trigger('keydown', { key: 'Tab' })
    cy.get('#app-navigation .brand-lockup').should('be.focused')
    cy.get('button[aria-label="Fechar menu"]').click()
    cy.get('#app-navigation').should('not.have.class', 'sidebar--open')
    cy.get('#app-navigation').should('have.attr', 'inert')
    cy.get('#main-content').should('not.have.attr', 'inert')
    cy.focused().should('have.attr', 'aria-label', 'Abrir menu principal')
  })

  it('encerra a sessão e remove os dados locais no logout', () => {
    cy.intercept('GET', `${apiUrl}/me`, response({ user: customer }))
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] }))

    cy.visitAs('/app', customer)
    cy.contains('button', 'Sair da conta').click()

    cy.location('pathname').should('eq', '/login')
    cy.window().its('localStorage').invoke('getItem', 'loanflow.auth').should('be.null')
  })
})

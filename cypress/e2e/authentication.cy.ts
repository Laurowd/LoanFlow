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
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] })).as('getLoans')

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
  })

  it('autentica o cliente, restaura o destino e envia o token nas chamadas seguintes', () => {
    cy.intercept(
      'POST',
      `${apiUrl}/auth/login`,
      response({ token: 'cypress-token', user: customer }),
    ).as('login')
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] })).as('getLoans')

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
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] })).as('getLoans')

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
    cy.intercept('GET', `${apiUrl}/admin/loans`, response({ loans: [] })).as('getAdminLoans')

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
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] }))

    cy.visitAs('/app/loans', customer)
    cy.get('button[aria-label="Abrir menu principal"]').click()
    cy.get('#app-navigation').should('have.class', 'sidebar--open')
    cy.contains('#app-navigation a', 'Simular crédito').should('be.visible')
    cy.get('button[aria-label="Fechar menu"]').last().click()
    cy.get('#app-navigation').should('not.have.class', 'sidebar--open')
  })

  it('encerra a sessão e remove os dados locais no logout', () => {
    cy.intercept('GET', `${apiUrl}/me`, response({ user: customer }))
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] }))

    cy.visitAs('/app', customer)
    cy.contains('button', 'Sair da conta').click()

    cy.location('pathname').should('eq', '/login')
    cy.window().its('localStorage').invoke('getItem', 'loanflow.auth').should('be.null')
  })
})

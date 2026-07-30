/// <reference types="cypress" />

import { apiUrl, corsHeaders, customer, response } from '../support/test-data'

describe('Cadastro de cliente', () => {
  const password = 'LoanFlow123'
  const registration = {
    name: 'Lauro Cypress',
    email: 'lauro.cypress@loanflow.dev',
    cpf: '12345678901',
    monthlyIncome: 4200,
    creditScore: 690,
  }

  function fillRegistration() {
    cy.get('[data-cy="name-input"]').type(registration.name)
    cy.get('[data-cy="email-input"]').type(registration.email)
    cy.get('[data-cy="password-input"]').type(password)
    cy.get('[data-cy="cpf-input"]').type(registration.cpf)
    cy.get('[data-cy="monthly-income-input"]').clear().type(String(registration.monthlyIncome))
    cy.get('[data-cy="credit-score-input"]').clear().type(String(registration.creditScore))
  }

  beforeEach(() => {
    cy.clearLocalStorage()
    cy.mockApiPreflight()
  })

  it('mantém o cadastro em uma coluna e sem conteúdo promocional no celular', () => {
    cy.viewport(390, 844)
    cy.visit('/register')

    cy.get('.auth-mobile-header').should('be.visible').and('contain', 'LoanFlow')
    cy.get('.auth-mobile-header [data-cy="loanflow-logo"]').should('be.visible')
    cy.get('.auth-story').should('not.be.visible')
    cy.get('.registration-form').should('be.visible')
    cy.get('[data-cy="role-admin"]').should('not.exist')
    cy.contains('Administrador').should('not.exist')
    cy.document().then((document) => {
      expect(document.documentElement.scrollWidth).to.be.at.most(390)
    })
  })

  it('cria a conta, autentica e abre o painel do cliente', () => {
    const registeredUser = { ...customer, name: registration.name, email: registration.email }

    cy.intercept('POST', `${apiUrl}/users`, response({ user: registeredUser }, 201)).as(
      'createUser',
    )
    cy.intercept(
      'POST',
      `${apiUrl}/auth/login`,
      response({ token: 'cypress-token', user: registeredUser }),
    ).as('login')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.visit('/register')
    fillRegistration()

    cy.contains('button', 'Criar e entrar').should('not.be.disabled').click()

    cy.wait('@createUser')
      .its('request.body')
      .should((body) => {
        expect(body).to.deep.equal({ ...registration, password })
        expect(body).not.to.have.property('role')
        expect(body.monthlyIncome).to.be.a('number')
        expect(body.creditScore).to.be.a('number')
      })
    cy.wait('@login').its('request.body').should('deep.equal', {
      email: registration.email,
      password,
    })
    cy.wait('@getLoans')

    cy.location('pathname').should('eq', '/app')
    cy.contains('h1', 'Olá, Lauro').should('be.visible')
    cy.contains('Teto da análise automática').should('be.visible')
    cy.contains('Nenhuma solicitação ainda').should('be.visible')
  })

  it('mantém o cadastro imutável e repete somente o login quando o acesso automático falha', () => {
    const registeredUser = { ...customer, name: registration.name, email: registration.email }
    let createCalls = 0
    let loginCalls = 0

    cy.intercept('POST', `${apiUrl}/users`, (request) => {
      createCalls += 1
      request.reply({
        ...response({ user: registeredUser }, 201),
        delay: 250,
      })
    }).as('createUser')
    cy.intercept('POST', `${apiUrl}/auth/login`, (request) => {
      loginCalls += 1

      request.reply(
        loginCalls === 1
          ? response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503)
          : response({ token: 'retry-token', user: registeredUser }),
      )
    }).as('login')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.visit('/register')
    fillRegistration()
    cy.contains('button', 'Criar e entrar').click()

    cy.get('fieldset').should('be.disabled')
    cy.get('[data-cy="email-input"]').should('be.disabled')
    cy.get('[data-cy="password-input"]').should('be.disabled')
    cy.wait('@createUser')
    cy.wait('@login')

    cy.contains('.form-error', 'Sua conta foi criada').should('be.visible')
    cy.get('fieldset').should('be.disabled')
    cy.contains('button', 'Tentar entrar novamente').should('not.be.disabled').click()

    cy.wait('@login').its('request.body').should('deep.equal', {
      email: registration.email,
      password,
    })
    cy.wait('@getLoans')
    cy.location('pathname').should('eq', '/app')
    cy.then(() => {
      expect(createCalls).to.equal(1)
      expect(loginCalls).to.equal(2)
    })
  })

  it('reconcilia o cadastro pelo login quando a resposta de criação se perde', () => {
    const registeredUser = { ...customer, name: registration.name, email: registration.email }
    let createCalls = 0

    cy.intercept('POST', `${apiUrl}/users`, (request) => {
      createCalls += 1
      request.reply(response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503))
    }).as('createUser')
    cy.intercept(
      'POST',
      `${apiUrl}/auth/login`,
      response({ token: 'recovered-token', user: registeredUser }),
    ).as('login')
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] })).as('getLoans')

    cy.visit('/register')
    fillRegistration()
    cy.contains('button', 'Criar e entrar').click()
    cy.wait('@createUser')

    cy.contains('.form-error', 'Não foi possível confirmar se a conta foi criada').should(
      'be.visible',
    )
    cy.get('fieldset').should('be.disabled')
    cy.contains('button', 'Verificar cadastro e entrar').click()
    cy.wait('@login').its('request.body').should('deep.equal', {
      email: registration.email,
      password,
    })
    cy.wait('@getLoans')

    cy.location('pathname').should('eq', '/app')
    cy.then(() => expect(createCalls).to.equal(1))
  })

  it('exibe o conflito genérico e não tenta autenticar quando a conta já existe', () => {
    let loginCalls = 0

    cy.intercept('POST', `${apiUrl}/users`, {
      statusCode: 409,
      headers: corsHeaders,
      body: { message: 'Account already registered', code: 'USER_ALREADY_REGISTERED' },
    }).as('createUser')
    cy.intercept('POST', `${apiUrl}/auth/login`, (request) => {
      loginCalls += 1
      request.reply(response({}))
    })

    cy.visit('/register')
    fillRegistration()
    cy.contains('button', 'Criar e entrar').click()

    cy.wait('@createUser')
    cy.contains('.form-error', 'Já existe um cadastro com esses dados.').should('be.visible')
    cy.contains('button', 'Criar e entrar').should('not.be.disabled')
    cy.then(() => expect(loginCalls).to.equal(0))
  })

  it('não envia renda com fração inferior a um centavo', () => {
    cy.visit('/register')
    fillRegistration()
    cy.get('[data-cy="monthly-income-input"]').clear().type('4200.001')

    cy.get('[data-cy="monthly-income-input"]').should('have.attr', 'aria-invalid', 'true')
    cy.contains('button', 'Criar e entrar').should('be.disabled')
  })
})

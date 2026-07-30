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
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] })).as('getLoans')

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

  it('exibe o erro da API e não tenta autenticar quando o e-mail já existe', () => {
    let loginCalls = 0

    cy.intercept('POST', `${apiUrl}/users`, {
      statusCode: 409,
      headers: corsHeaders,
      body: { message: 'Email already registered', code: 'EMAIL_ALREADY_REGISTERED' },
    }).as('createUser')
    cy.intercept('POST', `${apiUrl}/auth/login`, (request) => {
      loginCalls += 1
      request.reply(response({}))
    })

    cy.visit('/register')
    fillRegistration()
    cy.contains('button', 'Criar e entrar').click()

    cy.wait('@createUser')
    cy.contains('.form-error', 'Este e-mail já está cadastrado.').should('be.visible')
    cy.contains('button', 'Criar e entrar').should('not.be.disabled')
    cy.then(() => expect(loginCalls).to.equal(0))
  })

  it('orienta o cliente quando o CPF já está cadastrado', () => {
    cy.intercept('POST', `${apiUrl}/users`, {
      statusCode: 409,
      headers: corsHeaders,
      body: { message: 'CPF already registered', code: 'CPF_ALREADY_REGISTERED' },
    }).as('createUser')

    cy.visit('/register')
    fillRegistration()
    cy.contains('button', 'Criar e entrar').click()

    cy.wait('@createUser')
    cy.contains('.form-error', 'Este CPF já está cadastrado.').should('be.visible')
    cy.contains('button', 'Criar e entrar').should('not.be.disabled')
  })
})

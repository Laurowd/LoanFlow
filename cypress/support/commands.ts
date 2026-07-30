/// <reference types="cypress" />

export interface TestUser {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
  cpf?: string
  monthly_income?: string
  credit_score?: number
  created_at?: string
}

declare global {
  namespace Cypress {
    interface Chainable {
      mockApiPreflight(): Chainable<null>
      visitAs(path: string, user: TestUser, token?: string): Chainable<AUTWindow>
    }
  }
}

Cypress.Commands.add('mockApiPreflight', () => {
  return cy.intercept('OPTIONS', 'http://localhost:3333/**', {
    statusCode: 204,
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'access-control-allow-headers': 'Content-Type, Authorization, Idempotency-Key',
    },
  })
})

Cypress.Commands.add('visitAs', (path, user, token = 'cypress-token') => {
  cy.intercept('GET', 'http://localhost:3333/me', {
    statusCode: 200,
    body: { user },
  })

  return cy.visit(path, {
    onBeforeLoad(window) {
      window.localStorage.setItem('loanflow.auth', JSON.stringify({ token, user }))
    },
  })
})

export {}

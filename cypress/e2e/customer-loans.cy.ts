/// <reference types="cypress" />

import {
  apiUrl,
  customer,
  makeInstallment,
  makeLoan,
  response,
  type TestInstallment,
} from '../support/test-data'

describe('Jornada de empréstimo do cliente', () => {
  beforeEach(() => {
    cy.clearLocalStorage()
    cy.mockApiPreflight()
  })

  it('simula uma proposta autoaprovada e cria o empréstimo', () => {
    const loan = makeLoan()
    const installments = [makeInstallment()]
    const decision = {
      approved: true,
      status: 'auto_approved',
      reason: 'Proposta dentro da política de crédito.',
      incomeCommitment: 0.1094,
    }

    cy.intercept(
      'POST',
      `${apiUrl}/loans/simulate`,
      response({
        amount: 3500,
        installments: 8,
        interestRate: 5,
        totalPayable: 3675,
        installmentValue: 459.38,
        decision,
      }),
    ).as('simulateLoan')
    cy.intercept('POST', `${apiUrl}/loans`, response({ loan, installments, decision }, 201)).as(
      'createLoan',
    )
    cy.intercept('GET', `${apiUrl}/loans/${loan.id}`, response({ loan, installments })).as(
      'getLoan',
    )

    cy.visitAs('/app/simulate', customer)
    cy.contains('label', 'Valor solicitado').find('input').clear().type('3500')
    cy.get('[data-cy="installments-input"]').clear().type('8')
    cy.contains('button', 'Simular').click()

    cy.wait('@simulateLoan').should(({ request }) => {
      expect(request.body).to.deep.equal({ amount: 3500, installments: 8 })
      expect(request.headers.authorization).to.equal('Bearer cypress-token')
    })
    cy.contains('Aprovado automaticamente').should('be.visible')
    cy.contains('h2', '459,38').should('be.visible')
    cy.contains('dd', '3.675,00').should('be.visible')
    cy.contains('Proposta dentro da política de crédito.').should('be.visible')

    cy.contains('label', 'Valor solicitado').find('input').clear().type('3600')
    cy.contains('button', 'Solicitar agora').should('not.exist')
    cy.contains('Aprovado automaticamente').should('not.exist')
    cy.contains('label', 'Valor solicitado').find('input').clear().type('3500')
    cy.contains('button', 'Simular').click()
    cy.wait('@simulateLoan')

    cy.contains('button', 'Solicitar agora').click()
    cy.wait('@createLoan')
      .its('request.body')
      .should('deep.equal', { amount: 3500, installments: 8 })
    cy.wait('@getLoan')
    cy.location('pathname').should('eq', `/app/loans/${loan.id}`)
    cy.contains('h1', 'Detalhes do empréstimo').should('be.visible')
    cy.contains('Parcela').should('be.visible')
  })

  it('lista os contratos e filtra por situação', () => {
    const loans = [
      makeLoan({ id: 'loan-pending', status: 'pending_review' }),
      makeLoan({ id: 'loan-approved', status: 'approved' }),
      makeLoan({ id: 'loan-auto-approved', status: 'auto_approved' }),
      makeLoan({ id: 'loan-active', status: 'active' }),
      makeLoan({ id: 'loan-rejected', status: 'rejected' }),
    ]

    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans })).as('getLoans')
    cy.visitAs('/app/loans', customer)
    cy.wait('@getLoans')

    cy.get('.loan-card').should('have.length', 5)
    cy.contains('.segmented-control button', 'Rejeitados').click()
    cy.get('.loan-card').should('have.length', 1).and('contain.text', 'Rejeitado')
    cy.contains('.segmented-control button', 'Aprovados').click()
    cy.get('.loan-card').should('have.length', 3).and('contain.text', 'Aprovado')
  })

  it('paga uma parcela e atualiza o contrato quitado', () => {
    const loan = makeLoan({ installments: 1, status: 'approved' })
    const pendingInstallment = makeInstallment({ amount: loan.total_payable })
    const paidInstallment: TestInstallment = {
      ...pendingInstallment,
      status: 'paid',
      paid_at: '2026-07-18T15:00:00.000Z',
    }
    const paidLoan = makeLoan({ ...loan, status: 'paid' })
    let detailsCalls = 0

    cy.intercept('GET', `${apiUrl}/loans/${loan.id}`, (request) => {
      detailsCalls += 1
      request.reply(
        response(
          detailsCalls === 1
            ? { loan, installments: [pendingInstallment] }
            : { loan: paidLoan, installments: [paidInstallment] },
        ),
      )
    }).as('getLoan')
    cy.intercept(
      'POST',
      `${apiUrl}/installments/${pendingInstallment.id}/pay`,
      response({ payment: { id: 'payment-1' }, installment: paidInstallment, loan: paidLoan }, 201),
    ).as('payInstallment')

    cy.visitAs(`/app/loans/${loan.id}`, customer)
    cy.wait('@getLoan')
    cy.contains('tr', '#1')
      .as('installmentRow')
      .within(() => {
        cy.contains('Pendente').should('be.visible')
        cy.contains('button', 'Pagar').click()
      })

    cy.contains('[role="alertdialog"]', 'Confirmar pagamento').should('be.visible')
    cy.contains('[role="alertdialog"] button', 'Confirmar pagamento').click()

    cy.wait('@payInstallment')
      .its('request.headers.authorization')
      .should('eq', 'Bearer cypress-token')
    cy.wait('@getLoan')
    cy.contains('Quitado').should('be.visible')
    cy.contains('.form-success', 'Parcela paga com sucesso.').should('be.visible')
    cy.get('@installmentRow').within(() => {
      cy.contains('Pago').should('be.visible')
      cy.contains('button', 'Pago').should('be.disabled')
    })
  })
})

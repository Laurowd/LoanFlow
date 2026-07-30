/// <reference types="cypress" />

import { admin, apiUrl, customer, makeInstallment, makeLoan, response } from '../support/test-data'

describe('Revisão administrativa de empréstimos', () => {
  const pendingLoan = makeLoan({
    id: 'loan-review',
    status: 'pending_review',
    amount: 8000,
    installments: 12,
    installment_value: 700,
    total_payable: 8400,
    decision_reason: 'Valor acima do limite de aprovação automática.',
    user_name: customer.name,
    user_email: customer.email,
    user_monthly_income: 2000,
    user_credit_score: 610,
  })

  beforeEach(() => {
    cy.clearLocalStorage()
    cy.mockApiPreflight()
  })

  it('impede que um cliente comum acesse o backoffice', () => {
    let adminCalls = 0

    cy.intercept('GET', `${apiUrl}/admin/loans`, (request) => {
      adminCalls += 1
      request.reply(response({ loans: [] }))
    })
    cy.intercept('GET', `${apiUrl}/me`, response({ user: customer }))
    cy.intercept('GET', `${apiUrl}/loans/my`, response({ loans: [] }))

    cy.visitAs('/admin', customer)

    cy.location('pathname').should('eq', '/app')
    cy.contains('h1', 'Olá, Cliente').should('be.visible')
    cy.then(() => expect(adminCalls).to.equal(0))
  })

  it('resume a carteira e destaca propostas de alto risco', () => {
    const safePendingLoan = makeLoan({
      id: 'loan-safe-review',
      status: 'pending_review',
      user_name: 'Cliente Moderado',
      user_email: 'moderado@loanflow.dev',
      user_monthly_income: 5000,
      user_credit_score: 690,
    })
    const loans = [
      pendingLoan,
      safePendingLoan,
      makeLoan({ id: 'loan-approved', status: 'approved' }),
      makeLoan({ id: 'loan-rejected', status: 'rejected' }),
    ]

    cy.intercept('GET', `${apiUrl}/admin/loans`, response({ loans })).as('getAdminLoans')
    cy.visitAs('/admin', admin)
    cy.wait('@getAdminLoans')

    cy.contains('article', 'Pendentes').find('strong').should('have.text', '2')
    cy.contains('article', 'Aprovados').find('strong').should('have.text', '1')
    cy.contains('article', 'Rejeitados').find('strong').should('have.text', '1')
    cy.contains('article', 'Atenção de risco').find('strong').should('have.text', '1')
    cy.get('.loan-card').should('have.length', 2)
  })

  it('exige justificativa e rejeita uma proposta pendente', () => {
    let rejectCalls = 0
    const rejectedLoan = {
      ...pendingLoan,
      status: 'rejected' as const,
      decision_reason: 'Risco incompatível com a política.',
    }

    cy.intercept(
      'GET',
      `${apiUrl}/admin/loans/${pendingLoan.id}`,
      response({ loan: pendingLoan, installments: [] }),
    ).as('getLoan')
    cy.intercept('PATCH', `${apiUrl}/admin/loans/${pendingLoan.id}/reject`, (request) => {
      rejectCalls += 1
      request.reply(response({ loan: rejectedLoan }))
    }).as('rejectLoan')

    cy.visitAs(`/admin/loans/${pendingLoan.id}`, admin)
    cy.wait('@getLoan')
    cy.contains('button', 'Rejeitar').click()

    cy.contains('.form-error', 'Informe uma justificativa para rejeitar.').should('be.visible')
    cy.then(() => expect(rejectCalls).to.equal(0))

    cy.get('textarea').type('Risco incompatível com a política.')
    cy.contains('button', 'Rejeitar').click()
    cy.contains('[role="alertdialog"]', 'Rejeitar esta proposta?').should('be.visible')
    cy.contains('[role="alertdialog"] button', 'Confirmar rejeição').click()
    cy.wait('@rejectLoan').should(({ request }) => {
      expect(request.body).to.deep.equal({ reason: 'Risco incompatível com a política.' })
      expect(request.headers.authorization).to.equal('Bearer cypress-token')
    })

    cy.contains('Rejeitado').should('be.visible')
    cy.contains('h2', 'Decisão já registrada').should('be.visible')
    cy.contains('.form-success', 'Proposta rejeitada e justificativa registrada.').should(
      'be.visible',
    )
    cy.contains('button', 'Aprovar').should('not.exist')
    cy.contains('button', 'Rejeitar').should('not.exist')
  })

  it('aprova uma proposta e apresenta o cronograma gerado', () => {
    const approvedLoan = { ...pendingLoan, status: 'approved' as const }
    const installments = [
      makeInstallment({ id: 'admin-installment-1', loan_id: pendingLoan.id, amount: 700 }),
      makeInstallment({
        id: 'admin-installment-2',
        loan_id: pendingLoan.id,
        installment_number: 2,
        due_date: '2026-09-10T12:00:00.000Z',
        amount: 700,
      }),
    ]

    cy.intercept(
      'GET',
      `${apiUrl}/admin/loans/${pendingLoan.id}`,
      response({ loan: pendingLoan, installments: [] }),
    ).as('getLoan')
    cy.intercept(
      'PATCH',
      `${apiUrl}/admin/loans/${pendingLoan.id}/approve`,
      response({ loan: approvedLoan, installments }),
    ).as('approveLoan')

    cy.visitAs(`/admin/loans/${pendingLoan.id}`, admin)
    cy.wait('@getLoan')
    cy.contains('button', 'Aprovar').click()
    cy.contains('[role="alertdialog"]', 'Aprovar esta proposta?').should('be.visible')
    cy.contains('[role="alertdialog"] button', 'Confirmar aprovação').click()
    cy.wait('@approveLoan').should(({ request }) => {
      expect(request.method).to.equal('PATCH')
      expect(request.headers.authorization).to.equal('Bearer cypress-token')
    })

    cy.contains('Aprovado').should('be.visible')
    cy.contains('.form-success', 'Proposta aprovada com sucesso.').should('be.visible')
    cy.contains('h2', 'Decisão já registrada').should('be.visible')
    cy.contains('tr', '#1').should('contain.text', '700,00')
    cy.contains('tr', '#2').should('contain.text', '700,00')
    cy.contains('button', 'Pagar').should('not.exist')
  })

  it('transforma a fila em cartões legíveis no celular', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', `${apiUrl}/admin/loans`, response({ loans: [pendingLoan] })).as(
      'getAdminLoans',
    )

    cy.visitAs('/admin/loans', admin)
    cy.wait('@getAdminLoans')

    cy.get('.responsive-table thead').should('have.css', 'display', 'none')
    cy.get('td[data-label="Cliente"]').should('be.visible').and('contain.text', customer.name)
    cy.get('.table-frame').then(($frame) => {
      expect($frame[0].scrollWidth).to.be.at.most($frame[0].clientWidth + 1)
    })
  })
})

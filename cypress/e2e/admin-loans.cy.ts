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

    cy.intercept('GET', `${apiUrl}/admin/loans?*`, (request) => {
      adminCalls += 1
      request.reply(response({ loans: [] }))
    })
    cy.intercept('GET', `${apiUrl}/me`, response({ user: customer }))
    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [] }))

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

    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans })).as('getAdminLoans')
    cy.visitAs('/admin', admin)
    cy.wait('@getAdminLoans')

    cy.contains('article', 'Pendentes').find('strong').should('have.text', '2')
    cy.contains('article', 'Aprovados').find('strong').should('have.text', '1')
    cy.contains('article', 'Rejeitados').find('strong').should('have.text', '1')
    cy.contains('article', 'Risco recente').find('strong').should('have.text', '1')
    cy.get('.loan-card').should('have.length', 2)
  })

  it('não declara a fila zerada quando o painel mostra somente uma amostra', () => {
    const recentLoans = Array.from({ length: 25 }, (_, index) =>
      makeLoan({ id: `loan-approved-recent-${index}`, status: 'approved' }),
    )

    cy.intercept(
      'GET',
      `${apiUrl}/admin/loans?*`,
      response({ loans: recentLoans, nextCursor: recentLoans[24]?.id }),
    ).as('getAdminLoans')

    cy.visitAs('/admin', admin)
    cy.wait('@getAdminLoans')

    cy.contains('article', 'Pendentes').find('strong').should('have.text', '0')
    cy.contains('article', 'Aprovados').find('strong').should('have.text', '25')
    cy.contains('Nenhuma pendência na amostra recente').should('be.visible')
    cy.contains('Não há propostas aguardando decisão entre as 25 mais recentes.').should(
      'be.visible',
    )
    cy.contains('Fila pendente zerada').should('not.exist')
  })

  it('carrega páginas adicionais da fila somente sob demanda', () => {
    const secondLoan = makeLoan({
      id: 'loan-second-page',
      status: 'approved',
      user_name: 'Cliente da segunda página',
    })
    let pageCalls = 0

    cy.intercept('GET', `${apiUrl}/admin/loans?*`, (request) => {
      pageCalls += 1
      expect(request.query.limit).to.equal('25')
      expect(request.query.cursor).to.equal(pageCalls === 1 ? undefined : pendingLoan.id)
      request.reply(
        pageCalls === 1
          ? response({ loans: [pendingLoan], nextCursor: pendingLoan.id })
          : response({ loans: [secondLoan], nextCursor: null }),
      )
    }).as('getAdminLoans')

    cy.visitAs('/admin/loans', admin)
    cy.wait('@getAdminLoans')
    cy.contains('td[data-label="Cliente"]', customer.name).should('be.visible')
    cy.then(() => expect(pageCalls).to.equal(1))

    cy.contains('button', 'Carregar mais propostas').click()
    cy.wait('@getAdminLoans')
    cy.contains('td[data-label="Cliente"]', 'Cliente da segunda página').should('be.visible')
    cy.then(() => expect(pageCalls).to.equal(2))
  })

  it('pagina o status no servidor e ignora uma resposta anterior obsoleta', () => {
    const staleLoan = makeLoan({
      id: 'loan-stale-all-statuses',
      status: 'approved',
      user_name: 'Resposta obsoleta',
    })
    const firstPendingLoan = makeLoan({
      id: 'loan-filtered-pending-a',
      status: 'pending_review',
      user_name: 'Pendente da primeira página',
    })
    const secondPendingLoan = makeLoan({
      id: 'loan-filtered-pending-b',
      status: 'pending_review',
      user_name: 'Pendente da segunda página',
    })
    let pendingCalls = 0

    cy.intercept('GET', `${apiUrl}/admin/loans?*`, (request) => {
      expect(request.query.limit).to.equal('25')

      if (request.query.status !== 'pending_review') {
        request.alias = 'allStatuses'
        request.reply({
          ...response({ loans: [staleLoan], nextCursor: null }),
          delay: 500,
        })
        return
      }

      pendingCalls += 1
      request.alias = 'pendingStatus'
      expect(request.query.cursor).to.equal(pendingCalls === 1 ? undefined : firstPendingLoan.id)
      request.reply(
        pendingCalls === 1
          ? response({ loans: [firstPendingLoan], nextCursor: firstPendingLoan.id })
          : response({ loans: [secondPendingLoan], nextCursor: null }),
      )
    })

    cy.visitAs('/admin/loans', admin)
    cy.contains('.segmented-control button', 'Em revisão').click()
    cy.wait('@pendingStatus')
    cy.wait('@allStatuses')

    cy.contains('td[data-label="Cliente"]', 'Pendente da primeira página').should('be.visible')
    cy.contains('Resposta obsoleta').should('not.exist')
    cy.contains('Busca e prioridade consideram somente 1 proposta já carregada').should(
      'be.visible',
    )

    cy.contains('button', 'Carregar mais propostas').click()
    cy.wait('@pendingStatus')
    cy.contains('td[data-label="Cliente"]', 'Pendente da segunda página').should('be.visible')
    cy.contains('button', 'Carregar mais propostas').should('not.exist')
    cy.then(() => expect(pendingCalls).to.equal(2))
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
        due_date: '2026-09-10',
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
    cy.get('#app').should('have.attr', 'inert')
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
    cy.get('#app').should('not.have.attr', 'inert')
    cy.get('#main-content').should('be.focused')
  })

  it('reconcilia a decisão quando a resposta da aprovação se perde', () => {
    const approvedLoan = { ...pendingLoan, status: 'approved' as const }
    const installments = [
      makeInstallment({
        id: 'admin-reconciled-installment',
        loan_id: pendingLoan.id,
        amount: pendingLoan.installment_value,
      }),
    ]
    let detailsCalls = 0

    cy.intercept('GET', `${apiUrl}/admin/loans/${pendingLoan.id}`, (request) => {
      detailsCalls += 1
      request.reply(
        response(
          detailsCalls === 1
            ? { loan: pendingLoan, installments: [] }
            : { loan: approvedLoan, installments },
        ),
      )
    }).as('getLoan')
    cy.intercept('PATCH', `${apiUrl}/admin/loans/${pendingLoan.id}/approve`, (request) => {
      request.reply(response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503))
    }).as('approveLoan')

    cy.visitAs(`/admin/loans/${pendingLoan.id}`, admin)
    cy.wait('@getLoan')
    cy.contains('button', 'Aprovar proposta').click()
    cy.contains('[role="alertdialog"] button', 'Confirmar aprovação').click()
    cy.wait('@approveLoan')
    cy.wait('@getLoan')

    cy.contains('.form-success', 'A aprovação foi confirmada').should('be.visible')
    cy.contains('h2', 'Decisão já registrada').should('be.visible')
    cy.contains('tr', '#1').should('contain.text', '700,00')
    cy.then(() => expect(detailsCalls).to.equal(2))
  })

  it('transforma a fila em cartões legíveis no celular', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', `${apiUrl}/admin/loans?*`, response({ loans: [pendingLoan] })).as(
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

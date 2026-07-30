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
    cy.intercept(
      'POST',
      `${apiUrl}/loans`,
      response({ loan, installments, decision, replayed: false }, 201),
    ).as('createLoan')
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
    cy.wait('@createLoan').should(({ request }) => {
      expect(request.body).to.deep.equal({ amount: 3500, installments: 8 })
      expect(request.headers['idempotency-key']).to.match(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      )
    })
    cy.wait('@getLoan')
    cy.location('pathname').should('eq', `/app/loans/${loan.id}`)
    cy.contains('h1', 'Detalhes do empréstimo').should('be.visible')
    cy.contains('Parcela').should('be.visible')
    cy.contains('10/08/2026').should('be.visible')
  })

  it('reutiliza a chave da solicitação depois de erro de rede e reload', () => {
    const loan = makeLoan({ id: 'loan-idempotent-reload' })
    const installments = [makeInstallment({ loan_id: loan.id })]
    const decision = {
      approved: true,
      status: 'auto_approved',
      reason: 'Loan matched automatic approval criteria.',
      incomeCommitment: 0.1094,
    }
    const creationKeys: string[] = []
    let creationCalls = 0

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
    cy.intercept('POST', `${apiUrl}/loans`, (request) => {
      creationCalls += 1
      creationKeys.push(String(request.headers['idempotency-key']))

      if (creationCalls === 1) {
        request.reply(response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503))
        return
      }

      request.reply(response({ loan, installments, decision, replayed: true }))
    }).as('createLoan')
    cy.intercept('GET', `${apiUrl}/loans/${loan.id}`, response({ loan, installments })).as(
      'getLoan',
    )

    cy.visitAs('/app/simulate', customer)
    cy.contains('button', 'Simular condições').click()
    cy.wait('@simulateLoan')
    cy.contains('button', 'Solicitar agora').click()
    cy.wait('@createLoan')

    cy.contains('.form-error', 'O serviço está indisponível no momento.').should('be.visible')
    cy.window().then((window) => {
      const rawAttempt = window.sessionStorage.getItem(
        `loanflow.loan-request-attempt:${customer.id}`,
      )
      expect(rawAttempt).to.contain(creationKeys[0])
    })

    cy.reload()
    cy.wait('@simulateLoan')
    cy.contains('Uma tentativa anterior está sendo retomada').should('be.visible')
    cy.get('[data-cy="amount-input"]').should('be.disabled')
    cy.contains('button', 'Continuar solicitação').click()
    cy.wait('@createLoan')
    cy.wait('@getLoan')

    cy.location('pathname').should('eq', `/app/loans/${loan.id}`)
    cy.then(() => {
      expect(creationCalls).to.equal(2)
      expect(creationKeys[1]).to.equal(creationKeys[0])
    })
    cy.window().then((window) => {
      expect(
        window.sessionStorage.getItem(`loanflow.loan-request-attempt:${customer.id}`),
      ).to.equal(null)
    })
  })

  it('lista os contratos e filtra por situação', () => {
    const loans = [
      makeLoan({ id: 'loan-pending', status: 'pending_review' }),
      makeLoan({ id: 'loan-approved', status: 'approved' }),
      makeLoan({ id: 'loan-auto-approved', status: 'auto_approved' }),
      makeLoan({ id: 'loan-active', status: 'active' }),
      makeLoan({ id: 'loan-rejected', status: 'rejected' }),
    ]
    let pageCalls = 0

    cy.intercept('GET', `${apiUrl}/loans/my?*`, (request) => {
      pageCalls += 1
      expect(request.query.limit).to.equal('25')
      expect(request.query.cursor).to.equal(pageCalls === 1 ? undefined : loans[2]?.id)

      request.reply(
        pageCalls === 1
          ? response({ loans: loans.slice(0, 3), nextCursor: loans[2]?.id })
          : response({ loans: loans.slice(3), nextCursor: null }),
      )
    }).as('getLoans')
    cy.visitAs('/app/loans', customer)
    cy.wait('@getLoans')

    cy.get('.loan-card').should('have.length', 3)
    cy.then(() => expect(pageCalls).to.equal(1))
    cy.contains('button', 'Carregar mais empréstimos').click()
    cy.wait('@getLoans')
    cy.get('.loan-card').should('have.length', 5)
    cy.contains('.segmented-control button', 'Rejeitados').click()
    cy.get('.loan-card').should('have.length', 1).and('contain.text', 'Rejeitado')
    cy.contains('.segmented-control button', 'Aprovados').click()
    cy.get('.loan-card').should('have.length', 3).and('contain.text', 'Aprovado')
    cy.then(() => expect(pageCalls).to.equal(2))
  })

  it('elimina contratos duplicados e interrompe ciclos de cursor', () => {
    const firstLoan = makeLoan({ id: 'loan-page-cycle-a', status: 'pending_review' })
    const secondLoan = makeLoan({ id: 'loan-page-cycle-b', status: 'approved' })
    const thirdLoan = makeLoan({ id: 'loan-page-cycle-c', status: 'paid' })
    const ignoredLoan = makeLoan({ id: 'loan-page-cycle-ignored', status: 'rejected' })
    let pageCalls = 0

    cy.intercept('GET', `${apiUrl}/loans/my?*`, (request) => {
      pageCalls += 1

      if (pageCalls === 1) {
        request.reply(
          response({
            loans: [firstLoan, firstLoan, secondLoan],
            nextCursor: firstLoan.id,
          }),
        )
        return
      }

      if (pageCalls === 2) {
        expect(request.query.cursor).to.equal(firstLoan.id)
        request.reply(
          response({
            loans: [secondLoan, thirdLoan, thirdLoan],
            nextCursor: secondLoan.id,
          }),
        )
        return
      }

      expect(request.query.cursor).to.equal(secondLoan.id)
      request.reply(response({ loans: [ignoredLoan], nextCursor: firstLoan.id }))
    }).as('getLoans')

    cy.visitAs('/app/loans', customer)
    cy.wait('@getLoans')
    cy.get('.loan-card').should('have.length', 2)

    cy.contains('button', 'Carregar mais empréstimos').click()
    cy.wait('@getLoans')
    cy.get('.loan-card').should('have.length', 3)

    cy.contains('button', 'Carregar mais empréstimos').click()
    cy.wait('@getLoans')
    cy.contains('.pagination-feedback', 'cursor já utilizado').should('be.visible')
    cy.get('.loan-card').should('have.length', 3)
    cy.then(() => expect(pageCalls).to.equal(3))
  })

  it('preserva a página atual e permite tentar novamente após erro de paginação', () => {
    const firstLoan = makeLoan({ id: 'loan-page-retry-a', status: 'approved' })
    const secondLoan = makeLoan({ id: 'loan-page-retry-b', status: 'paid' })
    let pageCalls = 0

    cy.intercept('GET', `${apiUrl}/loans/my?*`, (request) => {
      pageCalls += 1

      if (pageCalls === 1) {
        request.reply(response({ loans: [firstLoan], nextCursor: firstLoan.id }))
        return
      }

      expect(request.query.cursor).to.equal(firstLoan.id)
      request.reply(
        pageCalls === 2
          ? response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503)
          : response({ loans: [secondLoan], nextCursor: null }),
      )
    }).as('getLoans')

    cy.visitAs('/app/loans', customer)
    cy.wait('@getLoans')
    cy.contains('button', 'Carregar mais empréstimos').click()
    cy.wait('@getLoans')

    cy.get('.loan-card').should('have.length', 1)
    cy.get('.pagination-feedback').should('be.visible')
    cy.contains('button', 'Carregar mais empréstimos').should('be.enabled').click()
    cy.wait('@getLoans')

    cy.get('.loan-card').should('have.length', 2)
    cy.get('.pagination-feedback').should('not.exist')
    cy.contains('button', 'Carregar mais empréstimos').should('not.exist')
    cy.then(() => expect(pageCalls).to.equal(3))
  })

  it('trata o painel truncado como amostra quando não encontra parcelas recentes', () => {
    const recentLoans = Array.from({ length: 20 }, (_, index) =>
      makeLoan({ id: `loan-paid-recent-${index}`, status: 'paid' }),
    )

    cy.intercept(
      'GET',
      `${apiUrl}/loans/my?*`,
      response({ loans: recentLoans, nextCursor: recentLoans[19]?.id }),
    ).as('getLoans')

    cy.visitAs('/app', customer)
    cy.wait('@getLoans')

    cy.contains('article', 'Em andamento').find('strong').should('have.text', '0')
    cy.contains('article', 'Próxima parcela').within(() => {
      cy.contains('strong', '—').should('be.visible')
      cy.contains(
        'Nenhuma parcela pendente encontrada entre os 20 empréstimos mais recentes.',
      ).should('be.visible')
      cy.contains('Nenhuma parcela pendente no momento.').should('not.exist')
    })
    cy.contains('.dashboard-warning', 'consideram os 20 empréstimos mais recentes').should(
      'be.visible',
    )
  })

  it('sinaliza quando não consegue verificar as próximas parcelas do painel', () => {
    const loan = makeLoan({ id: 'loan-unavailable-installments', status: 'approved' })

    cy.intercept('GET', `${apiUrl}/loans/my?*`, response({ loans: [loan] })).as('getLoans')
    cy.intercept(
      'GET',
      `${apiUrl}/loans/${loan.id}`,
      response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503),
    ).as('getLoan')

    cy.visitAs('/app', customer)
    cy.wait(['@getLoans', '@getLoan'])

    cy.contains('.dashboard-warning', 'temporariamente indisponíveis').should('be.visible')
    cy.contains('article', 'Próxima parcela').within(() => {
      cy.contains('strong', 'Indisponível').should('be.visible')
      cy.contains('Nenhuma parcela pendente').should('not.exist')
    })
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
      response({ payment: { id: 'payment-1' }, installment: paidInstallment, loan: paidLoan }),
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
    cy.get('#app').should('have.attr', 'inert')
    cy.contains('[role="alertdialog"] button', 'Confirmar pagamento').click()

    cy.wait('@payInstallment')
      .its('request.headers.authorization')
      .should('eq', 'Bearer cypress-token')
    cy.wait('@getLoan')
    cy.contains('Quitado').should('be.visible')
    cy.contains('.form-success', 'Pagamento registrado com sucesso.').should('be.visible')
    cy.get('@installmentRow').within(() => {
      cy.contains('Pago').should('be.visible')
      cy.contains('button', 'Pago').should('be.disabled')
    })
    cy.get('#app').should('not.have.attr', 'inert')
    cy.get('#main-content').should('be.focused')
  })

  it('mantém a confirmação do pagamento quando a atualização do contrato falha', () => {
    const loan = makeLoan({ id: 'loan-refresh-failure', installments: 1, status: 'approved' })
    const pendingInstallment = makeInstallment({
      id: 'installment-refresh-failure',
      loan_id: loan.id,
      amount: loan.total_payable,
    })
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
        detailsCalls === 1
          ? response({ loan, installments: [pendingInstallment] })
          : response({ message: 'Temporary failure', code: 'TEMPORARY_FAILURE' }, 503),
      )
    }).as('getLoan')
    cy.intercept(
      'POST',
      `${apiUrl}/installments/${pendingInstallment.id}/pay`,
      response({
        payment: { id: 'payment-refresh' },
        installment: paidInstallment,
        loan: paidLoan,
      }),
    ).as('payInstallment')

    cy.visitAs(`/app/loans/${loan.id}`, customer)
    cy.wait('@getLoan')
    cy.contains('tr', '#1').within(() => {
      cy.contains('button', 'Pagar').click()
    })
    cy.contains('[role="alertdialog"] button', 'Confirmar pagamento').click()

    cy.wait('@payInstallment')
    cy.wait('@getLoan')
    cy.contains('.form-success', 'Pagamento registrado com sucesso.').should('be.visible')
    cy.contains('.refresh-warning', 'O pagamento foi confirmado').should('be.visible')
    cy.contains('Quitado').should('be.visible')
    cy.contains('tr', '#1').within(() => {
      cy.contains('Pago').should('be.visible')
      cy.contains('button', 'Pago').should('be.disabled')
    })
  })
})

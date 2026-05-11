import type { FastifyReply, FastifyRequest } from 'fastify';
import { LoanService } from '../services/loan-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';
import { requiredString } from '../shared/validation.js';

interface LoanParams {
  id: string;
}

interface ListQuery {
  status?: string;
}

interface RejectBody {
  reason: string;
}

export class AdminLoanController {
  private readonly loanService = LoanService.make();

  async list(request: FastifyRequest<{ Querystring: ListQuery }>, reply: FastifyReply) {
    const loans = await this.loanService.listLoansForAdmin(request.query.status);
    return reply.status(200).send({ loans });
  }

  async details(request: FastifyRequest<{ Params: LoanParams }>, reply: FastifyReply) {
    try {
      const result = await this.loanService.getLoanDetails(request.params.id, request.user);
      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }

  async approve(request: FastifyRequest<{ Params: LoanParams }>, reply: FastifyReply) {
    try {
      const result = await this.loanService.approveLoan(request.params.id, request.user.userId);
      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }

  async reject(request: FastifyRequest<{ Params: LoanParams; Body: RejectBody }>, reply: FastifyReply) {
    const { reason } = request.body;

    if (!requiredString(reason)) {
      return reply.status(400).send({ message: 'Rejection reason is required', code: 'REJECTION_REASON_REQUIRED' });
    }

    try {
      const loan = await this.loanService.rejectLoan(request.params.id, request.user.userId, reason);
      return reply.status(200).send({ loan });
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }
}

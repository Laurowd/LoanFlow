import type { FastifyReply, FastifyRequest } from 'fastify';
import { LoanService } from '../services/loan-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';

interface LoanBody {
  amount: number;
  installments: number;
}

interface LoanParams {
  id: string;
}

export class LoanController {
  private readonly loanService = LoanService.make();

  async simulate(request: FastifyRequest<{ Body: LoanBody }>, reply: FastifyReply) {
    const { amount, installments } = request.body;

    try {
      const result = await this.loanService.simulateLoan({
        userId: request.user.userId,
        amount,
        installments,
      });

      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }

  async create(request: FastifyRequest<{ Body: LoanBody }>, reply: FastifyReply) {
    const { amount, installments } = request.body;

    try {
      const result = await this.loanService.createLoan({
        userId: request.user.userId,
        amount,
        installments,
      });

      return reply.status(201).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }

  async myLoans(request: FastifyRequest, reply: FastifyReply) {
    const loans = await this.loanService.listUserLoans(request.user.userId);
    return reply.status(200).send({ loans });
  }

  async details(request: FastifyRequest<{ Params: LoanParams }>, reply: FastifyReply) {
    const { id } = request.params;

    try {
      const result = await this.loanService.getLoanDetails(id, request.user);
      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }
}

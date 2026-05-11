import type { FastifyReply, FastifyRequest } from 'fastify';
import { PaymentService } from '../services/payment-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';
import { requiredString } from '../shared/validation.js';

interface InstallmentParams {
  id: string;
}

export class PaymentController {
  private readonly paymentService = new PaymentService();

  async pay(request: FastifyRequest<{ Params: InstallmentParams }>, reply: FastifyReply) {
    const { id } = request.params;

    if (!requiredString(id)) {
      return reply.status(400).send({ message: 'Installment id is required', code: 'INSTALLMENT_ID_REQUIRED' });
    }

    try {
      const result = await this.paymentService.payInstallment(id, request.user.userId);
      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }
}

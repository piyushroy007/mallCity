import { ErrorHandler, Injectable, Injector } from '@angular/core';
import { LoggerService } from './logger.service';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(private injector: Injector) {}

  handleError(error: unknown): void {
    const logger = this.injector.get(LoggerService);
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Unhandled UI error: ${message}`);
  }
}

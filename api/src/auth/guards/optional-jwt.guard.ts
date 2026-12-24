import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

function isAccountDisabled(err: unknown): boolean {
  if (!(err instanceof UnauthorizedException)) return false;
  const body = err.getResponse();
  return (
    typeof body === 'object' &&
    body !== null &&
    (body as { code?: unknown }).code === 'ACCOUNT_DISABLED'
  );
}

/** Auth JWT optionnelle — laisse passer les invités, mais bloque un compte désactivé. */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const result = super.canActivate(context);
    if (result instanceof Promise) {
      return result.catch((err: unknown) => {
        if (isAccountDisabled(err)) throw err;
        return true;
      });
    }
    return result;
  }

  handleRequest<TUser>(err: unknown, user: TUser): TUser | undefined {
    if (isAccountDisabled(err)) {
      throw err;
    }
    return user || undefined;
  }
}

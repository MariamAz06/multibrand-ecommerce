import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { UserDocument } from '../../users/schemas/user.schema.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UserDocument => {
    const req = ctx.switchToHttp().getRequest<{ user: UserDocument }>();
    return req.user;
  },
);

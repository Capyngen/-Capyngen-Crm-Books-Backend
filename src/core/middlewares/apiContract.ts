import { Request, Response, NextFunction } from 'express';
import { requestContext } from '../../context';
import { getPagination, paginationMeta } from '../http/apiResponse';

export const apiContract = (req: Request, res: Response, next: NextFunction) => {
  const originalJson = res.json.bind(res);
  const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);

  res.json = ((body: any) => {
    // Mongoose documents may retain a transaction session. Normalize them before
    // destructuring the payload, otherwise internal state leaks into the envelope.
    if (body && typeof body.toJSON === 'function') body = body.toJSON();
    const planLimit = res.statusCode >= 400 ? requestContext.getStore()?.planLimit : undefined;
    if (planLimit) { res.status(403); body = { success: false, ...planLimit }; }
    const isSuccess = res.statusCode < 400 && body?.success !== false;
    const message = body?.message || (isSuccess ? 'Request successful' : 'Request failed');
    let data = body?.data;
    let meta = body?.meta;

    if (Array.isArray(body)) {
      data = body;
    } else if (data === undefined && body && typeof body === 'object' && isSuccess) {
      const { success: _success, message: _message, ...rest } = body;
      data = rest;
    } else if (data === undefined) {
      data = null;
    }

    if (Array.isArray(data) && !Number.isInteger(meta?.totalCount)) {
      const totalCount = data.length;
      data = data.slice(skip, skip + limit);
      meta = { ...meta, ...paginationMeta(page, limit, totalCount) };
    }

    return originalJson({
      success: isSuccess,
      message,
      ...(body?.code ? { code: body.code } : {}),
      data,
      ...(meta ? { meta } : {}),
    });
  }) as Response['json'];

  next();
};

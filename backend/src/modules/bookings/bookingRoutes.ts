import { Router } from 'express';
import { validate } from '@middleware/validation';
import { authMiddleware, requireRole } from '@middleware/authMiddleware';
import { bookingService } from './bookingService';
import { 
  createBookingSchema, 
  updateBookingSchema, 
  bookingParamsSchema, 
  listBookingsQuerySchema,
  calendarQuerySchema,
  confirmBookingSchema,
  cancelBookingSchema 
} from './bookingSchema';
import { success, paginated } from '@utils/apiResponse';

export const bookingRouter = Router();

bookingRouter.use(authMiddleware);

bookingRouter.get('/', validate(listBookingsQuerySchema), async (req, res) => {
  const { page, limit, sortBy, sortOrder, ...filters } = req.query as any;
  const processedFilters: any = { ...filters };
  if (filters.startDate) processedFilters.startDate = new Date(filters.startDate);
  if (filters.endDate) processedFilters.endDate = new Date(filters.endDate);
  
  const result = await bookingService.list(req.tenant!.id, processedFilters, { page, limit, sortBy, sortOrder });
  res.json(paginated(result.bookings, page, limit, result.total));
});

bookingRouter.get('/calendar', validate(calendarQuerySchema), async (req, res) => {
  const { startDate, endDate, roomIds } = req.query as any;
  const bookings = await bookingService.getCalendarData(
    req.tenant!.id,
    new Date(startDate),
    new Date(endDate),
    roomIds?.split(',')
  );
  res.json(success(bookings));
});

bookingRouter.post('/', validate(createBookingSchema), async (req, res) => {
  const { startTime, endTime, ...data } = req.body;
  const booking = await bookingService.create(req.tenant!.id, req.user!.id, {
    ...data,
    startTime: new Date(startTime),
    endTime: new Date(endTime),
  });
  res.status(201).json(success(booking));
});

bookingRouter.get('/:id', validate(bookingParamsSchema), async (req, res) => {
  const booking = await bookingService.getById(req.tenant!.id, req.params.id);
  res.json(success(booking));
});

bookingRouter.patch('/:id', validate(updateBookingSchema), async (req, res) => {
  const { startTime, endTime, ...data } = req.body;
  const updateData: any = { ...data };
  if (startTime) updateData.startTime = new Date(startTime);
  if (endTime) updateData.endTime = new Date(endTime);
  
  const booking = await bookingService.update(
    req.tenant!.id, 
    req.params.id, 
    req.user!.id, 
    req.user!.role, 
    updateData
  );
  res.json(success(booking));
});

bookingRouter.post('/:id/confirm', validate(confirmBookingSchema), async (req, res) => {
  const booking = await bookingService.confirm(req.tenant!.id, req.params.id, req.user!.id, req.user!.role);
  res.json(success(booking));
});

bookingRouter.post('/:id/cancel', validate(cancelBookingSchema), async (req, res) => {
  const booking = await bookingService.cancel(req.tenant!.id, req.params.id, req.user!.id, req.user!.role, req.body.reason);
  res.json(success(booking));
});
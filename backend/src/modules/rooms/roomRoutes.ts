import { Router } from 'express';
import { validate } from '@middleware/validation';
import { authMiddleware, requireRole } from '@middleware/authMiddleware';
import { roomService } from './roomService';
import { 
  createRoomSchema, 
  updateRoomSchema, 
  roomParamsSchema, 
  availabilityQuerySchema,
  listRoomsQuerySchema 
} from './roomSchema';
import { success, paginated } from '@utils/apiResponse';

export const roomRouter = Router();

roomRouter.use(authMiddleware);

roomRouter.get('/', validate(listRoomsQuerySchema), async (req, res) => {
  const { page, limit, sortBy, sortOrder, ...filters } = req.query as any;
  const result = await roomService.list(req.tenant!.id, filters, { page, limit, sortBy, sortOrder });
  res.json(paginated(result.rooms, page, limit, result.total));
});

roomRouter.post('/', validate(createRoomSchema), requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const room = await roomService.create(req.tenant!.id, req.body);
  res.status(201).json(success(room));
});

roomRouter.get('/:id', validate(roomParamsSchema), async (req, res) => {
  const room = await roomService.getById(req.tenant!.id, req.params.id);
  res.json(success(room));
});

roomRouter.patch('/:id', validate(updateRoomSchema), requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const room = await roomService.update(req.tenant!.id, req.params.id, req.body);
  res.json(success(room));
});

roomRouter.delete('/:id', validate(roomParamsSchema), requireRole('ADMIN'), async (req, res) => {
  await roomService.delete(req.tenant!.id, req.params.id);
  res.json(success({ message: 'Room deleted' }));
});

roomRouter.get('/:id/availability', validate(availabilityQuerySchema), async (req, res) => {
  const { startDate, endDate } = req.query as any;
  const availability = await roomService.checkAvailability(
    req.tenant!.id, 
    req.params.id, 
    new Date(startDate), 
    new Date(endDate)
  );
  res.json(success(availability));
});

roomRouter.get('/:id/availability-slots', validate(availabilityQuerySchema), async (req, res) => {
  const { startDate, endDate } = req.query as any;
  const slots = await roomService.getAvailabilitySlots(
    req.tenant!.id, 
    req.params.id, 
    new Date(startDate), 
    new Date(endDate)
  );
  res.json(success(slots));
});
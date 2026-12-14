import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { model, Types } from 'mongoose';

import { UserFlyerStatus } from '@kinowki/shared';
import { UserOfferService } from '../user-offer/user-offer.service';
import { UserService } from '../user/user.service';
import { UserFlyer, UserFlyerSchema } from './user-flyer.schema';
import { UserFlyerService } from './user-flyer.service';

describe('User flyer update', () => {
  const flyers = model(UserFlyer.name, UserFlyerSchema);
  let service: UserFlyerService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        UserFlyerService,
        { provide: getModelToken(UserFlyer.name), useValue: flyers },
        { provide: UserService, useValue: {} },
        { provide: UserOfferService, useValue: {} },
      ],
    }).compile();
    service = moduleRef.get(UserFlyerService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('requires both the record and owner to match in the write itself', async () => {
    const id = new Types.ObjectId();
    const owner = new Types.ObjectId();
    const update = jest.spyOn(flyers.collection, 'findOneAndUpdate').mockResolvedValue(null);

    await expect(
      service.updateOwned(id.toString(), owner.toString(), { status: UserFlyerStatus.TRADE })
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(update).toHaveBeenCalledWith({ _id: id, user: owner }, expect.anything(), expect.anything());
  });

  it('only writes status and note, even if the request contains other fields', async () => {
    const id = new Types.ObjectId();
    const owner = new Types.ObjectId();
    const changes = { status: UserFlyerStatus.HAVE, note: '' };
    const body = { ...changes, user: new Types.ObjectId(), flyer: new Types.ObjectId(), flyerName: 'changed' };
    const update = jest
      .spyOn(flyers.collection, 'findOneAndUpdate')
      .mockResolvedValue({ _id: id, user: owner, ...changes });

    await service.updateOwned(id.toString(), owner.toString(), body);
    expect(update).toHaveBeenCalledWith(expect.anything(), { $set: changes }, expect.anything());
  });
});

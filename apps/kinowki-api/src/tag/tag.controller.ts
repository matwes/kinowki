import { Controller } from '@nestjs/common';

import { CreateTagDto, TagDto, UpdateTagDto } from '@kinowki/shared';

import { CrudBodies } from '../validation/request-validation';
import { namedBodies } from '../validation/schemas';
import { CrudController } from '../utils';
import { Tag } from './tag.schema';
import { TagService } from './tag.service';

@CrudBodies(namedBodies)
@Controller('tag')
export class TagController extends CrudController<Tag, TagDto, CreateTagDto, UpdateTagDto> {
  name = 'tag';

  constructor(tagService: TagService) {
    super(tagService);
  }
}

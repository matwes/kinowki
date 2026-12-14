import { Injectable } from '@nestjs/common';

import { readEnvironment } from './environment.schema';

@Injectable()
export class EnvironmentService {
  readonly config = readEnvironment(process.env);
}

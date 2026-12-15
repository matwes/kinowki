export interface PageParams {
  first: number;
  rows: number;
}

export interface PageDto<T> {
  data: T[];
  totalRecords: number;
}

export interface PageResponseDto<T> extends PageDto<T> {
  message: string;
}

export interface ApiResponseDto<T> {
  message: string;
  data: T;
}

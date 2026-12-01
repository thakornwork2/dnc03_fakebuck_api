/** Success response envelope: every successful body is wrapped in `data`. */
export interface DataResponse<T> {
  data: T;
}

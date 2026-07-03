export interface RecordFrame {
  v: 1;
  t: "rec";
  sid: string; // session id — groups all frames of one relay loop
  ri: number;  // record index within this batch (not the record's UUID)
  rn: number;  // total records in this batch
  fi: number;  // frame index within this record's chunk sequence
  fn: number;  // total frame count for this record
  c: string;   // raw slice of the record's JSON string
}

export interface AckFrame {
  v: 1;
  t: "ack";
  sid: string;
  res: (0 | 1)[]; // index-aligned with ri; 1 = submitMatchRecord resolved (201)
}

export type RelayFrame = RecordFrame | AckFrame;

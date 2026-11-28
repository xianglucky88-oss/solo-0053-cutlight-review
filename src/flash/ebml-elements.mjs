// 本工作台解析 WebM 所需的 EBML 元素标识。
export const ids = {
  Header: 0x1a45dfa3,
  DocType: 0x4282,
  Segment: 0x18538067,
  Info: 0x1549a966,
  TimecodeScale: 0x2ad7b1,
  Duration: 0x4489,
  Tracks: 0x1654ae6b,
  TrackEntry: 0xae,
  TrackNumber: 0xd7,
  TrackType: 0x83,
  CodecID: 0x86,
  FlagLacing: 0x9c,
  Video: 0xe0,
  PixelWidth: 0xb0,
  PixelHeight: 0xba,
  Interlaced: 0x9a,
  CropBottom: 0x54aa,
  CropTop: 0x54bb,
  CropLeft: 0x54cc,
  CropRight: 0x54dd,
  DisplayWidth: 0x54b0,
  DisplayHeight: 0x54ba,
  Cluster: 0x1f43b675,
  Timecode: 0xe7,
  SimpleBlock: 0xa3,
  BlockGroup: 0xa0,
  Block: 0xa1
};

// 这些元素的载荷按子元素继续解析，其余按标量/二进制跳过。
export const masters = new Set([
  ids.Header, ids.Segment, ids.Info, ids.Tracks, ids.TrackEntry,
  ids.Video, ids.Cluster, ids.BlockGroup
]);

export function extractField(frame, parity) {
  const field = frame.fields[parity];
  return {data:field.data, width:field.width, height:field.height, box:{x:0, y:0, width:field.width, height:field.height}};
}

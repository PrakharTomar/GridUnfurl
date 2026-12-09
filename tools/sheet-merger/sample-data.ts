export const sampleCsvA = [
  "Record Key,Left Value,Notes",
  "rec-001,alpha,exact match",
  " REC-002 ,beta,spacing and case are ignored",
  "rec-003,unpaired,shown in a left or outer join",
  "rec-004,first duplicate,duplicate keys expand",
  "rec-004,second duplicate,duplicate keys expand",
  ",blank-key row,blank keys never match",
].join("\r\n");

export const sampleCsvB = [
  "Lookup Code,Right Value,Detail",
  "REC-001,one,first reference",
  "rec-002,two,second reference",
  "rec-004,first copy,duplicate keys expand",
  "rec-004,second copy,duplicate keys expand",
  "ref-005,reference only,shown in a right or outer join",
  ",empty key,blank keys never match",
].join("\r\n");

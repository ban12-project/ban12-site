// The credit is the approved public attribution, never a credential.
export const credit = process.env.NEXT_PUBLIC_RMB_CREDIT?.trim();
export const showBanknote =
  process.env.NODE_ENV === 'development' || Boolean(credit);
export const banknoteSource =
  'https://wuhan.pbc.gov.cn/chubanwu/114566/114579/4356048/4356262/2021100915341668702.pdf#page=7';

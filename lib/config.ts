// Single place to change prices, capacity, deadline.
export const FOOD = {
  full: { label: 'Full', price: 350, serves: 3 },
  half: { label: 'Half', price: 300, serves: 2 },
} as const;

export const TIMEZONE = 'Asia/Colombo';
export const OPEN_HOUR = 8;
export const OPEN_MINUTE = 30;
export const CLOSE_HOUR = 10;
export const CLOSE_MINUTE = 30;
export const COLOMBO_OFFSET = '+05:30'; // Sri Lanka has no DST
export const MAX_QTY = 50; // most Full or Half one voter can choose
export const RETENTION_DAYS = 14; // MongoDB deletes older data automatically (TTL indexes)

export const lkr = (n: number) => `Rs. ${n.toLocaleString('en-LK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const pickLabel = (p: { full: number; half: number }) => [p.full && `${p.full} Full`, p.half && `${p.half} Half`].filter(Boolean).join(' + ');
export const lkr2 = (n: number) => `Rs. ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

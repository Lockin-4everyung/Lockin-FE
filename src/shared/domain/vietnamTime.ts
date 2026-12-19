const timeZone = 'Asia/Ho_Chi_Minh';
const time = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const day = new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'numeric' });
const weekday = new Intl.DateTimeFormat('vi-VN', { timeZone, weekday: 'short' });
const date = new Intl.DateTimeFormat('vi-VN', { timeZone, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatVietnamTime = (value: string) => time.format(new Date(value));
export const formatVietnamDay = (value: string) => day.format(new Date(value));
export const formatVietnamWeekday = (value: string) => weekday.format(new Date(value)).replace(/^Th\s*(\d)$/, 'T$1');
export const formatVietnamDate = (value: string) => date.format(new Date(value));

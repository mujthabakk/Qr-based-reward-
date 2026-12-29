/** name@bank. The part after @ never has a dot, which is how an email address typed by mistake is caught. */
export const UPI_ID = /^[a-z0-9][a-z0-9._-]{1,98}@[a-z][a-z0-9]{1,63}$/;

/** The standard link that UPI apps open, or read from a QR code, with everything filled in. */
export const upiLink = (r: { upiId: string; name: string; valuePaise: number; note: string }) =>
  `upi://pay?pa=${encodeURIComponent(r.upiId).replace("%40", "@")}&pn=${encodeURIComponent(r.name)}&am=${(r.valuePaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(r.note)}`;

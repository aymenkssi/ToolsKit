export const site = {
  get name() { return process.env.SITE_NAME || "Offres en direct"; },
  get url() { return (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, ""); },
};

export const count = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n < 2 ? one : many}`;

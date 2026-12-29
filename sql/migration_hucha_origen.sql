-- Concepto/origen libre para ingresos externos a la hucha (origen "Otros").
alter table saving_movements
  add column if not exists origin text;;

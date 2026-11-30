export type Currency = "COP" | "EUR"

export const CURRENCY_CONFIG: Record<Currency, { locale: string; symbol: string }> = {
  COP: { locale: "es-CO", symbol: "$" },
  EUR: { locale: "es-ES", symbol: "€" },
}

export interface Dictionary {
  app: { name: string; tagline: string }
  nav: {
    dashboard: string
    presupuestos: string
    ahorros: string
    gastosFuturos: string
    compromisos: string
    ingresos: string
    gastos: string
    personas: string
    guia: string
    ajustes: string
  }
  dashboard: {
    title: string
    subtitle: string
    ingresos: string
    gastos: string
    balance: string
    ultimosIngresos: string
    ultimosGastos: string
    sinIngresos: string
    sinGastos: string
  }
  gastos: {
    title: string
    subtitle: string
    newGasto: string
    newTitle: string
    editTitle: string
    persona: string
    selectPersona: string
    monto: string
    montoPlaceholder: string
    concepto: string
    conceptoPlaceholder: string
    fecha: string
    rubro: string
    sinRubro: string
    hucha: string
    sinHucha: string
    guardar: string
    guardarCambios: string
    total: string
    empty: string
    deleteConfirm: string
  }
  ingresos: {
    title: string
    subtitle: string
    newIngreso: string
    newTitle: string
    editTitle: string
    persona: string
    selectPersona: string
    monto: string
    montoPlaceholder: string
    concepto: string
    conceptoPlaceholder: string
    fecha: string
    guardar: string
    guardarCambios: string
    total: string
    empty: string
    deleteConfirm: string
  }
  personas: {
    title: string
    subtitle: string
    newPersona: string
    newTitle: string
    editTitle: string
    nombre: string
    nombrePlaceholder: string
    crearPersona: string
    guardarCambios: string
    count: string
    empty: string
    deleteConfirm: string
  }
  presupuestos: {
    title: string
    plantillas: string
    nueva: string
    emptyTemplates: string
    mes: string
    rubroPlaceholder: string
    montoPlaceholder: string
    agregarRubro: string
    mesesFinancieros: string
    emptyMonths: string
    verDetalle: string
    newTemplateTitle: string
    editTemplateTitle: string
    nombre: string
    nombrePlaceholder: string
    crearPlantilla: string
    guardarCambios: string
    newCategory: string
    editCategory: string
    catNombre: string
    catMonto: string
    tieneSubcategorias: string
    valorCalculado: string
    deleteTemplateConfirm: string
    deleteMonthConfirm: string
  }
  presupuestoDetail: {
    notFound: string
    ingresos: string
    presupuestado: string
    gastado: string
    balance: string
    empty: string
  }
  guia: {
    title: string
    subtitle: string
    step1Title: string
    step1Desc: string
    step2Title: string
    step2Desc: string
    step3Title: string
    step3Desc: string
    step4Title: string
    step4Desc: string
    step5Title: string
    step5Desc: string
    step6Title: string
    step6Desc: string
    step7Title: string
    step7Desc: string
    step8Title: string
    step8Desc: string
    step9Title: string
    step9Desc: string
    consejos: string
    tip1: string
    tip2: string
    tip3: string
    tip4: string
    tip5: string
  }
  personalizacion: {
    title: string
    subtitle: string
    idioma: string
    moneda: string
    estandar: string
    kellycaribe: string
    standardDesc: string
    caribeDesc: string
    copDesc: string
    eurDesc: string
  }
  common: {
    loading: string
    save: string
    saveChanges: string
    delete: string
    cancel: string
    ok: string
    error: string
    search: string
    filter: string
    all: string
  }
  ahorros: {
    title: string
    subtitle: string
    totalAhorrado: string
    numHuchas: string
    newHucha: string
    newTitle: string
    editTitle: string
    nombre: string
    nombrePlaceholder: string
    descripcion: string
    descripcionPlaceholder: string
    guardar: string
    guardarCambios: string
    empty: string
    deleteConfirm: string
    agregarDinero: string
    retirarDinero: string
    monto: string
    montoPlaceholder: string
    notas: string
    notasPlaceholder: string
    fecha: string
    successMessage: string
  }
  gastosFuturos: {
    title: string
    subtitle: string
    newTitle: string
    editTitle: string
    totalPrevisto: string
    pendientes: string
    titulo: string
    tituloPlaceholder: string
    descripcion: string
    descripcionPlaceholder: string
    categoria: string
    categoriaPlaceholder: string
    monto: string
    montoPlaceholder: string
    fecha: string
    guardar: string
    guardarCambios: string
    empty: string
    deleteConfirm: string
    marcarCompletado: string
    successMessage: string
  }
  compromisos: {
    title: string
    subtitle: string
    newTitle: string
    editTitle: string
    nombre: string
    nombrePlaceholder: string
    descripcion: string
    descripcionPlaceholder: string
    montoTotal: string
    saldoActual: string
    rubro: string
    sinRubro: string
    guardar: string
    guardarCambios: string
    empty: string
    deleteConfirm: string
    pagar: string
    pagoMonto: string
    pagoNotas: string
    pagoFecha: string
    totalDeuda: string
    pagosRecientes: string
    progreso: string
    sinPagos: string
  }
  misTareas: {
    title: string
    subtitle: string
    newTitle: string
    editTitle: string
    titulo: string
    tituloPlaceholder: string
    descripcion: string
    descripcionPlaceholder: string
      prioridad: string
      categoria: string
      estado: string
      sinCategoria: string
    fechaLimite: string
    sinFecha: string
    guardar: string
    guardarCambios: string
    empty: string
    deleteConfirm: string
    searchPlaceholder: string
    all: string
    pending: string
    inProgress: string
    done: string
    low: string
    medium: string
    high: string
    overdue: string
    collapseAll: string
    expandAll: string
    categories: string
    newCategory: string
    editCategory: string
    categoryName: string
    categoryNamePlaceholder: string
    noCategories: string
    deleteCategoryConfirm: string
    categoryHasTasks: string
    completed: string
    total: string
  }
  ajustes: {
    title: string
    perfil: string
    cerrarSesion: string
    idioma: string
    moneda: string
    guiaUso: string
    version: string
  }
}

export type Language = "standard" | "kellycaribe"

export function formatCurrency(amount: number, currency: Currency): string {
  const config = CURRENCY_CONFIG[currency]
  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

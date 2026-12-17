import { Prisma } from '@prisma/client'
import {
  addDays,
  getDayInTimeZone,
  startOfDayInTimeZone,
  STORE_TIME_ZONE,
} from '@/core/time/time-zone'
import {
  ACTIVE_STATUSES,
  getWarrantyEnd,
  OrderPriority,
  OrderStatus,
} from '@/domain/service-order/enterprise/entities/service-order'
import {
  CHANNEL_LABELS,
  NoticeChannel,
} from '@/domain/service-order/application/use-cases/register-customer-notice'
import {
  DEMO_ACCOUNTS,
  DEMO_SECOND_TECHNICIAN,
  DEMO_TENANT_ID,
  DEMO_TENANT_SLUG,
  DEMO_USERS,
  demoId,
} from './demo'

// The demo store as of a moment: a small repair shop with two months of
// work behind it. Every date is counted back from that moment, so the
// dashboard always has the last 30 days filled. The same moment always gives
// the same store, ids included. Nothing here is a real person: the phones use
// area code 00, which does not exist, and the e-mails end in .test

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WARRANTY_DAYS = 90

// The store works from 8h to 18h, in Brazil
const OPENING_HOUR = 8
const CLOSING_HOUR = 18

const GROUP = {
  customers: 2,
  devices: 3,
  orders: 4,
  items: 5,
  history: 6,
}

export interface DemoDataset {
  tenant: Prisma.TenantCreateManyInput
  users: Prisma.UserCreateManyInput[]
  customers: Prisma.CustomerCreateManyInput[]
  devices: Prisma.DeviceCreateManyInput[]
  serviceOrders: Prisma.ServiceOrderCreateManyInput[]
  items: Prisma.ServiceOrderItemCreateManyInput[]
  history: Prisma.ServiceOrderHistoryCreateManyInput[]
  counter: Prisma.ServiceOrderCounterCreateManyInput
}

// prettier-ignore
const CUSTOMERS = [
  { name: 'Ana Beatriz Lima', email: 'ana.lima@exemplo.test', neighborhood: 'Pinheiros' },
  { name: 'Bruno Carvalho', email: null, neighborhood: 'Mooca' },
  { name: 'Camila Rocha', email: 'camila.rocha@exemplo.test', neighborhood: 'Santana' },
  { name: 'Daniel Ferreira', email: null, neighborhood: 'Tatuapé' },
  { name: 'Eduarda Martins', email: 'eduarda@exemplo.test', neighborhood: 'Vila Mariana' },
  { name: 'Felipe Araújo', email: null, neighborhood: 'Lapa' },
  { name: 'Gabriela Souza', email: 'gabi.souza@exemplo.test', neighborhood: 'Butantã' },
  { name: 'Henrique Alves', email: null, neighborhood: 'Ipiranga' },
  { name: 'Isabela Castro', email: 'isabela.castro@exemplo.test', neighborhood: 'Perdizes' },
  { name: 'João Pedro Moreira', email: null, neighborhood: 'Penha' },
  { name: 'Larissa Pinto', email: 'larissa.pinto@exemplo.test', neighborhood: 'Saúde' },
  { name: 'Marcelo Teixeira', email: null, neighborhood: 'Barra Funda' },
  { name: 'Natália Ribeiro', email: 'natalia@exemplo.test', neighborhood: 'Aclimação' },
  { name: 'Otávio Mendes', email: null, neighborhood: 'Vila Prudente' },
  { name: 'Renata Barbosa', email: 'renata.barbosa@exemplo.test', neighborhood: 'Jabaquara' },
]

// The customer is a position in CUSTOMERS, from 1
// prettier-ignore
const DEVICES = [
  { customer: 1, type: 'SMARTPHONE', brand: 'Samsung', model: 'Galaxy A54', color: 'Preto', condition: 'Riscos na traseira', accessories: 'Capinha' },
  { customer: 2, type: 'SMARTPHONE', brand: 'Apple', model: 'iPhone 12', color: 'Azul', condition: null, accessories: null },
  { customer: 3, type: 'NOTEBOOK', brand: 'Dell', model: 'Inspiron 15', color: 'Prata', condition: 'Tampa amassada', accessories: 'Carregador' },
  { customer: 4, type: 'SMARTPHONE', brand: 'Motorola', model: 'Moto G84', color: 'Grafite', condition: null, accessories: null },
  { customer: 5, type: 'TABLET', brand: 'Apple', model: 'iPad 9ª geração', color: 'Cinza', condition: 'Tela trincada', accessories: 'Capa' },
  { customer: 6, type: 'CONSOLE', brand: 'Sony', model: 'PlayStation 5', color: 'Branco', condition: null, accessories: 'Um controle' },
  { customer: 7, type: 'SMARTPHONE', brand: 'Xiaomi', model: 'Redmi Note 12', color: 'Verde', condition: null, accessories: null },
  { customer: 8, type: 'NOTEBOOK', brand: 'Lenovo', model: 'IdeaPad 3', color: 'Cinza', condition: null, accessories: 'Carregador' },
  { customer: 9, type: 'SMARTPHONE', brand: 'Samsung', model: 'Galaxy S21', color: 'Branco', condition: 'Riscos na tela', accessories: null },
  { customer: 10, type: 'SMARTWATCH', brand: 'Apple', model: 'Watch SE', color: 'Preto', condition: null, accessories: 'Pulseira' },
  { customer: 11, type: 'SMARTPHONE', brand: 'Apple', model: 'iPhone 13', color: 'Rosa', condition: null, accessories: 'Capinha' },
  { customer: 12, type: 'DESKTOP', brand: 'Dell', model: 'OptiPlex 3080', color: 'Preto', condition: null, accessories: 'Cabo de força' },
  { customer: 13, type: 'SMARTPHONE', brand: 'Motorola', model: 'Edge 30', color: 'Cinza', condition: null, accessories: null },
  { customer: 14, type: 'NOTEBOOK', brand: 'Acer', model: 'Aspire 5', color: 'Prata', condition: null, accessories: 'Carregador e mochila' },
  { customer: 15, type: 'SMARTPHONE', brand: 'Samsung', model: 'Galaxy A14', color: 'Preto', condition: 'Tela trincada', accessories: null },
  { customer: 1, type: 'TABLET', brand: 'Samsung', model: 'Galaxy Tab A8', color: 'Cinza', condition: null, accessories: null },
  { customer: 3, type: 'SMARTPHONE', brand: 'Apple', model: 'iPhone 11', color: 'Branco', condition: null, accessories: null },
  { customer: 6, type: 'CONSOLE', brand: 'Nintendo', model: 'Switch', color: 'Vermelho e azul', condition: null, accessories: 'Joy-Cons' },
]

type ItemType = 'SERVICE' | 'PART' | 'OTHER'

interface Repair {
  problem: string
  diagnosis: string
  solution: string
  // The first one is the part whose price changes from device to device
  items: { type: ItemType; description: string; unitPrice: number }[]
}

const REPAIRS = {
  screen: {
    problem:
      'Tela quebrada depois de uma queda; o toque não responde na parte de baixo',
    diagnosis: 'Display e touch danificados. A placa não tem sinais de dano.',
    solution: 'Troca do conjunto da tela e teste do toque em toda a área.',
    items: [
      { type: 'PART', description: 'Tela (display e touch)', unitPrice: 380 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 120 },
    ],
  },
  battery: {
    problem: 'A bateria dura poucas horas e o aparelho desliga com 20%',
    diagnosis: 'Bateria com 68% da capacidade e começando a estufar.',
    solution: 'Troca da bateria e calibração.',
    items: [
      { type: 'PART', description: 'Bateria', unitPrice: 180 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 80 },
    ],
  },
  charging: {
    problem: 'Não carrega; só funciona com o cabo numa posição',
    diagnosis: 'Conector de carga oxidado.',
    solution: 'Troca do conector de carga e limpeza da placa.',
    items: [
      { type: 'PART', description: 'Conector de carga', unitPrice: 60 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 90 },
    ],
  },
  ssd: {
    problem: 'Muito lento e às vezes não liga',
    diagnosis: 'HD com setores defeituosos; os dados ainda podem ser copiados.',
    solution:
      'Troca do HD por um SSD de 480 GB, cópia dos dados e reinstalação do sistema.',
    items: [
      { type: 'PART', description: 'SSD 480 GB', unitPrice: 260 },
      {
        type: 'SERVICE',
        description: 'Cópia dos dados e instalação do sistema',
        unitPrice: 150,
      },
    ],
  },
  cleaning: {
    problem: 'Desliga sozinho depois de meia hora de uso',
    diagnosis: 'Pasta térmica ressecada e poeira acumulada no cooler.',
    solution: 'Limpeza interna e troca da pasta térmica.',
    items: [
      { type: 'SERVICE', description: 'Limpeza interna', unitPrice: 150 },
      { type: 'PART', description: 'Pasta térmica', unitPrice: 40 },
    ],
  },
  water: {
    problem: 'Caiu na água; liga, mas a tela fica preta',
    diagnosis: 'Oxidação na placa e no flex da tela.',
    solution: 'Banho químico na placa e troca do flex da tela.',
    items: [
      { type: 'PART', description: 'Flex da tela', unitPrice: 90 },
      {
        type: 'SERVICE',
        description: 'Banho químico na placa',
        unitPrice: 180,
      },
    ],
  },
  camera: {
    problem: 'A câmera traseira não foca',
    diagnosis: 'Módulo da câmera traseira com defeito.',
    solution: 'Troca do módulo da câmera traseira.',
    items: [
      { type: 'PART', description: 'Câmera traseira', unitPrice: 220 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 100 },
    ],
  },
  keyboard: {
    problem: 'Várias teclas pararam depois de cair café',
    diagnosis: 'Teclado danificado pelo líquido; a placa está boa.',
    solution: 'Troca do teclado.',
    items: [
      { type: 'PART', description: 'Teclado', unitPrice: 190 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 90 },
    ],
  },
  speaker: {
    problem: 'Não se ouve nada nas ligações',
    diagnosis: 'Alto-falante auricular queimado.',
    solution: 'Troca do alto-falante auricular.',
    items: [
      { type: 'PART', description: 'Alto-falante auricular', unitPrice: 70 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 80 },
    ],
  },
  software: {
    problem: 'Trava na tela de inicialização',
    diagnosis: 'Sistema corrompido depois de uma atualização interrompida.',
    solution: 'Cópia dos dados e reinstalação do sistema.',
    items: [
      {
        type: 'SERVICE',
        description: 'Cópia dos dados e reinstalação do sistema',
        unitPrice: 140,
      },
    ],
  },
  watchBattery: {
    problem: 'A tela não acende',
    diagnosis: 'Bateria estufada empurrando a tela.',
    solution: 'Troca da bateria e da vedação.',
    items: [
      { type: 'PART', description: 'Bateria', unitPrice: 210 },
      { type: 'SERVICE', description: 'Mão de obra e vedação', unitPrice: 110 },
    ],
  },
  powerSupply: {
    problem: 'Não liga; nenhuma luz acende',
    diagnosis: 'Fonte queimada; os outros componentes estão bons.',
    solution: 'Troca da fonte.',
    items: [
      { type: 'PART', description: 'Fonte 500 W', unitPrice: 280 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 60 },
    ],
  },
  joystick: {
    problem: 'O controle esquerdo se mexe sozinho nos jogos',
    diagnosis: 'Analógicos dos dois controles gastos.',
    solution: 'Troca dos analógicos.',
    items: [
      { type: 'PART', description: 'Analógico', unitPrice: 85 },
      { type: 'SERVICE', description: 'Mão de obra', unitPrice: 90 },
    ],
  },
} satisfies Record<string, Repair>

type Person = 'owner' | 'technician' | 'secondTechnician' | 'receptionist'

const PEOPLE: Record<Person, { id: string; name: string }> = {
  owner: DEMO_ACCOUNTS.owner,
  technician: DEMO_ACCOUNTS.technician,
  secondTechnician: DEMO_SECOND_TECHNICIAN,
  receptionist: DEMO_ACCOUNTS.receptionist,
}

interface OrderSpec {
  // A position in DEVICES, from 1
  device: number
  status: OrderStatus
  // How many days before the reset the order reached its status
  daysAgo: number
  repair: keyof typeof REPAIRS
  // What the customer said, when it is not the repair's
  problem?: string
  // The price of the repair's first item, when it is not the usual
  partPrice?: number
  technician?: Person
  createdBy?: Person
  priority?: OrderPriority
  discount?: number
  // In WAITING_APPROVAL or COMPLETED: the store already told the customer
  notified?: boolean
  // Spent some days waiting for the part, with this note
  partsNote?: string
  // The note of the change to the current status
  note?: string
  // Active and past the due day
  late?: boolean
}

// Several orders in each status, so the tour has something to show even
// after other visitors used some
// prettier-ignore
const ORDERS: OrderSpec[] = [
  // Delivered: two months of revenue
  { device: 3, status: 'DELIVERED', daysAgo: 52, repair: 'ssd', technician: 'technician' },
  { device: 1, status: 'DELIVERED', daysAgo: 45, repair: 'screen', partPrice: 330, technician: 'technician' },
  { device: 6, status: 'DELIVERED', daysAgo: 38, repair: 'cleaning', technician: 'secondTechnician', priority: 'LOW' },
  { device: 2, status: 'DELIVERED', daysAgo: 33, repair: 'battery', partPrice: 260, technician: 'technician', partsNote: 'Aguardando a bateria do fornecedor' },
  { device: 8, status: 'DELIVERED', daysAgo: 28, repair: 'keyboard', technician: 'secondTechnician', discount: 20 },
  { device: 9, status: 'DELIVERED', daysAgo: 23, repair: 'charging', technician: 'owner', createdBy: 'owner' },
  { device: 10, status: 'DELIVERED', daysAgo: 19, repair: 'watchBattery', technician: 'technician' },
  { device: 12, status: 'DELIVERED', daysAgo: 15, repair: 'powerSupply', technician: 'secondTechnician' },
  { device: 11, status: 'DELIVERED', daysAgo: 11, repair: 'screen', partPrice: 890, technician: 'technician', discount: 40 },
  { device: 4, status: 'DELIVERED', daysAgo: 8, repair: 'water', technician: 'technician', partsNote: 'Aguardando o flex da tela do fornecedor' },
  { device: 14, status: 'DELIVERED', daysAgo: 5, repair: 'software', technician: 'secondTechnician' },
  { device: 15, status: 'DELIVERED', daysAgo: 3, repair: 'charging', technician: 'owner', createdBy: 'owner' },
  { device: 17, status: 'DELIVERED', daysAgo: 1, repair: 'battery', partPrice: 220, technician: 'technician' },
  // Ready, two of them waiting for the store to tell the customer
  { device: 5, status: 'COMPLETED', daysAgo: 4, repair: 'screen', partPrice: 620, technician: 'secondTechnician', notified: true },
  { device: 7, status: 'COMPLETED', daysAgo: 2, repair: 'camera', technician: 'technician' },
  { device: 13, status: 'COMPLETED', daysAgo: 1, repair: 'speaker', technician: 'technician' },
  { device: 18, status: 'CANCELLED', daysAgo: 9, repair: 'joystick', technician: 'secondTechnician', note: 'Cliente não aprovou o orçamento' },
  // Quotes, two of them not sent yet
  { device: 16, status: 'WAITING_APPROVAL', daysAgo: 3, repair: 'screen', partPrice: 380, technician: 'secondTechnician', notified: true },
  { device: 2, status: 'WAITING_APPROVAL', daysAgo: 2, repair: 'camera', partPrice: 340, technician: 'technician' },
  { device: 14, status: 'WAITING_APPROVAL', daysAgo: 1, repair: 'keyboard', partPrice: 230, technician: 'secondTechnician' },
  { device: 9, status: 'APPROVED', daysAgo: 2, repair: 'battery', partPrice: 240, technician: 'technician' },
  { device: 1, status: 'IN_PROGRESS', daysAgo: 1, repair: 'charging', technician: 'technician' },
  { device: 8, status: 'IN_PROGRESS', daysAgo: 3, repair: 'ssd', technician: 'secondTechnician', priority: 'HIGH', late: true },
  { device: 10, status: 'WAITING_PARTS', daysAgo: 4, repair: 'screen', partPrice: 450, technician: 'technician', late: true, note: 'Aguardando a tela do fornecedor, prevista para esta semana' },
  // Being diagnosed: no diagnosis or items yet
  { device: 11, status: 'IN_ANALYSIS', daysAgo: 1, repair: 'software', technician: 'technician' },
  { device: 6, status: 'IN_ANALYSIS', daysAgo: 2, repair: 'cleaning', problem: 'Não lê discos e faz barulho ao receber um', technician: 'secondTechnician', late: true },
  { device: 4, status: 'IN_ANALYSIS', daysAgo: 3, repair: 'screen', problem: 'Tela piscando, com listras verdes', technician: 'technician' },
  // Just in, two of them with no technician yet
  { device: 3, status: 'OPEN', daysAgo: 2, repair: 'cleaning', problem: 'Esquenta muito e o cooler faz barulho', technician: 'technician' },
  { device: 15, status: 'OPEN', daysAgo: 1, repair: 'screen', problem: 'Manchas na tela depois de uma queda', priority: 'URGENT' },
  { device: 18, status: 'OPEN', daysAgo: 1, repair: 'charging', problem: 'Não carrega na base', createdBy: 'owner' },
]

// The way an order goes through the shop, as far as the status it is in
const STRAIGHT: OrderStatus[] = [
  'OPEN',
  'IN_ANALYSIS',
  'WAITING_APPROVAL',
  'APPROVED',
  'IN_PROGRESS',
  'COMPLETED',
  'DELIVERED',
]
const WITH_PARTS: OrderStatus[] = [
  'OPEN',
  'IN_ANALYSIS',
  'WAITING_APPROVAL',
  'APPROVED',
  'IN_PROGRESS',
  'WAITING_PARTS',
  'IN_PROGRESS',
  'COMPLETED',
  'DELIVERED',
]
const REFUSED: OrderStatus[] = [
  'OPEN',
  'IN_ANALYSIS',
  'WAITING_APPROVAL',
  'CANCELLED',
]

function pathTo(spec: OrderSpec): OrderStatus[] {
  if (spec.status === 'CANCELLED') return REFUSED

  const path =
    spec.partsNote || spec.status === 'WAITING_PARTS' ? WITH_PARTS : STRAIGHT

  return path.slice(0, path.indexOf(spec.status) + 1)
}

// How long an order stays in each status, in hours with the store open (ten
// a day)
const STAY_HOURS: Record<OrderStatus, [number, number]> = {
  OPEN: [1, 12],
  IN_ANALYSIS: [2, 20],
  WAITING_APPROVAL: [2, 24],
  APPROVED: [1, 6],
  IN_PROGRESS: [3, 20],
  WAITING_PARTS: [20, 50],
  COMPLETED: [3, 40],
  DELIVERED: [0, 0],
  CANCELLED: [0, 0],
}

// Who moves an order to each status
const MOVED_BY: Partial<Record<OrderStatus, 'technician' | 'receptionist'>> = {
  IN_ANALYSIS: 'technician',
  WAITING_APPROVAL: 'technician',
  APPROVED: 'receptionist',
  IN_PROGRESS: 'technician',
  WAITING_PARTS: 'technician',
  COMPLETED: 'technician',
  DELIVERED: 'receptionist',
  CANCELLED: 'receptionist',
}

// A fixed number in [0, 1) for each pair: the store looks varied, and the
// same moment always gives the same store
function noise(a: number, b: number) {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function between(min: number, max: number, a: number, b: number) {
  return min + (max - min) * noise(a, b)
}

function toMinute(time: number) {
  return Math.floor(time / MINUTE) * MINUTE
}

function hoursOf(day: string) {
  const start = startOfDayInTimeZone(day, STORE_TIME_ZONE).getTime()
  return {
    opening: start + OPENING_HOUR * HOUR,
    closing: start + CLOSING_HOUR * HOUR,
  }
}

function dayOf(time: number) {
  return getDayInTimeZone(new Date(time), STORE_TIME_ZONE)
}

// Moves by hours with the store open, from a time it is open: nobody works on
// an order at night, so the nights do not count
function backOpenHours(time: number, hours: number) {
  let left = hours * HOUR
  let day = dayOf(time)

  for (;;) {
    const { opening } = hoursOf(day)
    if (time - left >= opening) return time - left

    left -= time - opening
    day = addDays(day, -1)
    time = hoursOf(day).closing
  }
}

function forwardOpenHours(time: number, hours: number) {
  let left = hours * HOUR
  let day = dayOf(time)

  for (;;) {
    const { closing } = hoursOf(day)
    if (time + left <= closing) return time + left

    left -= closing - time
    day = addDays(day, 1)
    time = hoursOf(day).opening
  }
}

// What is left of the day the store is open, in hours
function hoursToClosing(time: number) {
  return (hoursOf(dayOf(time)).closing - time) / HOUR
}

function dueDay(day: string) {
  return new Date(`${day}T00:00:00.000Z`)
}

function brl(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export function buildDemoDataset(now: Date): DemoDataset {
  const today = getDayInTimeZone(now, STORE_TIME_ZONE)

  // Each order's timeline, counted back from when it reached its status
  const timelines = ORDERS.map((spec, index) => {
    const path = pathTo(spec)
    const day = addDays(today, -spec.daysAgo)
    const { opening } = hoursOf(day)
    // When the order reached each status on its path, and how many open
    // hours it stayed there
    const changes: number[] = []
    const stays: number[] = []

    changes[path.length - 1] = toMinute(
      opening + between(1, 9.5, index, 99) * HOUR,
    )

    for (let step = path.length - 2; step >= 0; step--) {
      const [min, max] = STAY_HOURS[path[step]]
      stays[step] = between(min, max, index, step)
      changes[step] = toMinute(backOpenHours(changes[step + 1], stays[step]))
    }

    return { spec, index, path, changes, stays }
  })

  // Numbered in the order they came in, like the store numbers them
  timelines.sort((a, b) => a.changes[0] - b.changes[0])

  const customers = new Map<number, number>()
  const devices = new Map<number, number>()
  for (const { spec, changes } of timelines) {
    const device = DEVICES[spec.device - 1]
    if (!devices.has(spec.device)) devices.set(spec.device, changes[0])
    if (!customers.has(device.customer)) {
      customers.set(device.customer, changes[0])
    }
  }

  const serviceOrders: Prisma.ServiceOrderCreateManyInput[] = []
  const items: Prisma.ServiceOrderItemCreateManyInput[] = []
  const history: Prisma.ServiceOrderHistoryCreateManyInput[] = []

  timelines.forEach(({ spec, index, path, changes, stays }, position) => {
    const number = position + 1
    const id = demoId(GROUP.orders, number)
    const repair: Repair = REPAIRS[spec.repair]
    const technician = spec.technician ? PEOPLE[spec.technician] : null
    const entry = changes[0]
    const current = path.length - 1
    const step = (status: OrderStatus) => path.indexOf(status)
    const reached = (status: OrderStatus) => step(status) >= 0

    // The quote is made at the end of the analysis
    const quoted = reached('WAITING_APPROVAL')
    const orderItems = quoted
      ? repair.items.map((item, itemIndex) => ({
          ...item,
          unitPrice:
            itemIndex === 0 && spec.partPrice ? spec.partPrice : item.unitPrice,
        }))
      : []
    const total = orderItems.reduce((sum, item) => sum + item.unitPrice, 0)

    orderItems.forEach((item) => {
      items.push({
        id: demoId(GROUP.items, items.length + 1),
        serviceOrderId: id,
        type: item.type,
        description: item.description,
        quantity: 1,
        unitPrice: item.unitPrice,
        totalPrice: item.unitPrice,
        createdAt: new Date(changes[step('WAITING_APPROVAL')] - 15 * MINUTE),
      })
    })

    const events: Omit<
      Prisma.ServiceOrderHistoryCreateManyInput,
      'id' | 'serviceOrderId'
    >[] = []

    // Something done while the order is in a status, part of the way in. In
    // the status it is in now, before that day ends, so it is not after now
    const during = (at: number, a: number, b: number, salt: number) => {
      const hours = at === current ? hoursToClosing(changes[at]) : stays[at]
      return toMinute(
        forwardOpenHours(changes[at], hours * between(a, b, index, salt)),
      )
    }

    if (technician) {
      events.push({
        userId: DEMO_ACCOUNTS.owner.id,
        action: 'TECHNICIAN_ASSIGNED',
        description: `Técnico atribuído: ${technician.name}`,
        oldValue: null,
        newValue: technician.id,
        createdAt: new Date(during(0, 0.1, 0.5, 50)),
      })
    }

    let customerNotifiedAt: Date | null = null

    path.forEach((status, at) => {
      if (at > 0) {
        const by = MOVED_BY[status]!
        const note =
          at === current
            ? spec.note
            : status === 'WAITING_PARTS'
              ? spec.partsNote
              : undefined

        events.push({
          userId: by === 'technician' ? technician!.id : PEOPLE.receptionist.id,
          action: 'STATUS_CHANGED',
          description:
            note || `Status alterado de ${path[at - 1]} para ${status}`,
          oldValue: path[at - 1],
          newValue: status,
          createdAt: new Date(changes[at]),
        })
      }

      // The store tells the customer about the quote and about the device
      // ready; in the status the order is in now, only if spec.notified
      const needsNotice =
        status === 'WAITING_APPROVAL' || status === 'COMPLETED'
      if (!needsNotice || (at === current && !spec.notified)) return

      const noticeAt = during(at, 0.2, 0.7, 70 + at)
      const channel: NoticeChannel =
        status === 'COMPLETED' || noise(index, 80) < 0.5 ? 'WHATSAPP' : 'PHONE'
      const notice = `Cliente avisado por ${CHANNEL_LABELS[channel]}`

      events.push({
        userId: PEOPLE.receptionist.id,
        action: 'CUSTOMER_NOTIFIED',
        description:
          status === 'WAITING_APPROVAL'
            ? `${notice}: orçamento de ${brl(total - (spec.discount ?? 0))}`
            : notice,
        oldValue: null,
        newValue: channel,
        createdAt: new Date(noticeAt),
      })

      if (at === current) customerNotifiedAt = new Date(noticeAt)
    })

    events.sort(
      (a, b) =>
        (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime(),
    )
    events.forEach((event) => {
      history.push({
        ...event,
        id: demoId(GROUP.history, history.length + 1),
        serviceOrderId: id,
      })
    })

    const completedAt = reached('COMPLETED')
      ? new Date(changes[step('COMPLETED')])
      : null
    const deliveredAt = reached('DELIVERED')
      ? new Date(changes[step('DELIVERED')])
      : null
    const entryDay = getDayInTimeZone(new Date(entry), STORE_TIME_ZONE)
    const dueDate = ACTIVE_STATUSES.includes(spec.status)
      ? spec.late
        ? addDays(today, -1 - (index % 3))
        : addDays(today, 2 + (index % 4))
      : addDays(entryDay, 5)
    const lastEvent = events[events.length - 1]?.createdAt as Date | undefined

    serviceOrders.push({
      id,
      tenantId: DEMO_TENANT_ID,
      customerId: demoId(GROUP.customers, DEVICES[spec.device - 1].customer),
      deviceId: demoId(GROUP.devices, spec.device),
      number,
      status: spec.status,
      priority: spec.priority ?? 'NORMAL',
      technicianId: technician?.id ?? null,
      createdById: PEOPLE[spec.createdBy ?? 'receptionist'].id,
      problemDescription: spec.problem ?? repair.problem,
      diagnosis: quoted ? repair.diagnosis : null,
      solution: completedAt ? repair.solution : null,
      entryDate: new Date(entry),
      estimatedDate: dueDay(dueDate),
      completedDate: completedAt,
      deliveredDate: deliveredAt,
      estimatedCost: quoted ? total : null,
      finalCost: null,
      discount: spec.discount ?? 0,
      internalNotes: null,
      customerNotes: null,
      warrantyDays: WARRANTY_DAYS,
      // From the delivery, as the use case does
      warrantyUntil: deliveredAt
        ? getWarrantyEnd(deliveredAt, WARRANTY_DAYS)
        : null,
      customerNotifiedAt,
      createdAt: new Date(entry),
      updatedAt: lastEvent ?? new Date(entry),
    })
  })

  return {
    tenant: {
      id: DEMO_TENANT_ID,
      name: 'Loja Demonstração',
      slug: DEMO_TENANT_SLUG,
      email: 'contato@demo.consertiva.test',
      isActive: true,
      // When the store was last recreated: the scheduler compares it with 4h
      createdAt: now,
    },
    users: DEMO_USERS.map((user) => ({
      id: user.id,
      tenantId: DEMO_TENANT_ID,
      name: user.name,
      email: user.email,
      password: user.passwordHash,
      role: user.role,
      isActive: true,
      createdAt: now,
    })),
    customers: CUSTOMERS.map((customer, index) => ({
      id: demoId(GROUP.customers, index + 1),
      tenantId: DEMO_TENANT_ID,
      name: customer.name,
      phone: `0090000${String(index + 1).padStart(4, '0')}`,
      email: customer.email,
      neighborhood: customer.neighborhood,
      city: 'São Paulo',
      state: 'SP',
      createdAt: new Date(customers.get(index + 1)! - 5 * MINUTE),
    })),
    devices: DEVICES.map((device, index) => ({
      id: demoId(GROUP.devices, index + 1),
      tenantId: DEMO_TENANT_ID,
      customerId: demoId(GROUP.customers, device.customer),
      type: device.type,
      brand: device.brand,
      model: device.model,
      color: device.color,
      condition: device.condition,
      accessories: device.accessories,
      createdAt: new Date(devices.get(index + 1)! - 3 * MINUTE),
    })),
    serviceOrders,
    items,
    history,
    counter: { tenantId: DEMO_TENANT_ID, lastNumber: ORDERS.length },
  }
}

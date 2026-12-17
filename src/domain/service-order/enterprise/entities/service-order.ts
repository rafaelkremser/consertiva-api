import { AggregateRoot } from '@/core/entities/aggregate-root'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { Optional } from '@/core/types/optional'
import {
  addDays,
  getDayInTimeZone,
  STORE_TIME_ZONE,
} from '@/core/time/time-zone'
import { ServiceOrderItemList } from './service-order-item-list'
import { ServiceOrderItem } from './service-order-item'
import { ServiceOrderStatusChangedEvent } from '../events/service-order-status-changed-event'
import { ServiceOrderCreatedEvent } from '../events/service-order-created-event'

// The last day of the warranty, kept as a day (midnight UTC) like the
// estimated date: the store's delivery day plus the warranty days. An
// instant would show as the next day for a delivery after 21h in Brazil
export function getWarrantyEnd(deliveredDate: Date, warrantyDays: number) {
  const deliveryDay = getDayInTimeZone(deliveredDate, STORE_TIME_ZONE)

  return new Date(`${addDays(deliveryDay, warrantyDays)}T00:00:00.000Z`)
}

export const ORDER_STATUSES = [
  'OPEN',
  'IN_ANALYSIS',
  'WAITING_APPROVAL',
  'APPROVED',
  'IN_PROGRESS',
  'WAITING_PARTS',
  'COMPLETED',
  'DELIVERED',
  'CANCELLED',
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

// Statuses the customer has to hear about: the quote to approve, and the
// device ready to pick up
export const CUSTOMER_NOTICE_STATUSES: OrderStatus[] = [
  'WAITING_APPROVAL',
  'COMPLETED',
]

// Still being worked on: not ready, delivered or cancelled yet
export const ACTIVE_STATUSES: OrderStatus[] = [
  'OPEN',
  'IN_ANALYSIS',
  'WAITING_APPROVAL',
  'APPROVED',
  'IN_PROGRESS',
  'WAITING_PARTS',
]

export type OrderPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export interface ServiceOrderProps {
  tenantId: UniqueEntityID
  customerId: UniqueEntityID
  deviceId: UniqueEntityID
  number: number
  status: OrderStatus
  priority: OrderPriority
  technicianId: UniqueEntityID | null
  createdById: UniqueEntityID
  problemDescription: string
  diagnosis: string | null
  solution: string | null
  entryDate: Date
  estimatedDate: Date | null
  completedDate: Date | null
  deliveredDate: Date | null
  estimatedCost: number | null
  finalCost: number | null
  discount: number
  internalNotes: string | null
  customerNotes: string | null
  warrantyDays: number
  warrantyUntil: Date | null
  // When the store last told the customer about the current status
  customerNotifiedAt: Date | null
  items: ServiceOrderItemList
  createdAt: Date
  updatedAt?: Date | null
}

export class ServiceOrder extends AggregateRoot<ServiceOrderProps> {
  get tenantId() {
    return this.props.tenantId
  }

  get customerId() {
    return this.props.customerId
  }

  get deviceId() {
    return this.props.deviceId
  }

  get number() {
    return this.props.number
  }

  get status() {
    return this.props.status
  }

  get priority() {
    return this.props.priority
  }

  get technicianId() {
    return this.props.technicianId
  }

  get createdById() {
    return this.props.createdById
  }

  get problemDescription() {
    return this.props.problemDescription
  }

  get diagnosis() {
    return this.props.diagnosis
  }

  get solution() {
    return this.props.solution
  }

  get entryDate() {
    return this.props.entryDate
  }

  get estimatedDate() {
    return this.props.estimatedDate
  }

  get completedDate() {
    return this.props.completedDate
  }

  get deliveredDate() {
    return this.props.deliveredDate
  }

  get estimatedCost() {
    return this.props.estimatedCost
  }

  get finalCost() {
    return this.props.finalCost
  }

  get discount() {
    return this.props.discount
  }

  get internalNotes() {
    return this.props.internalNotes
  }

  get customerNotes() {
    return this.props.customerNotes
  }

  get warrantyDays() {
    return this.props.warrantyDays
  }

  get warrantyUntil() {
    return this.props.warrantyUntil
  }

  get items() {
    return this.props.items
  }

  get createdAt() {
    return this.props.createdAt
  }

  get updatedAt() {
    return this.props.updatedAt
  }

  get totalItemsCost() {
    return this.items.getItems().reduce((sum, item) => sum + item.totalPrice, 0)
  }

  get totalWithDiscount() {
    const total = this.finalCost ?? this.estimatedCost ?? this.totalItemsCost
    return total - this.discount
  }

  get customerNotifiedAt() {
    return this.props.customerNotifiedAt
  }

  get needsCustomerNotice() {
    return (
      CUSTOMER_NOTICE_STATUSES.includes(this.status) && !this.customerNotifiedAt
    )
  }

  private touch() {
    this.props.updatedAt = new Date()
  }

  set status(status: OrderStatus) {
    const oldStatus = this.props.status

    if (oldStatus !== status) {
      this.props.status = status
      // A notice was about the old status; the new one needs its own
      this.props.customerNotifiedAt = null
      this.addDomainEvent(new ServiceOrderStatusChangedEvent(this, oldStatus))

      if (status === 'COMPLETED') {
        this.props.completedDate = new Date()
      }

      // The warranty runs from the day the customer takes the device back
      if (status === 'DELIVERED') {
        const deliveredDate = new Date()

        this.props.deliveredDate = deliveredDate
        this.props.warrantyUntil = getWarrantyEnd(
          deliveredDate,
          this.warrantyDays,
        )
      }
    }

    this.touch()
  }

  set priority(priority: OrderPriority) {
    this.props.priority = priority
    this.touch()
  }

  set technicianId(technicianId: UniqueEntityID | null) {
    this.props.technicianId = technicianId
    this.touch()
  }

  set problemDescription(problemDescription: string) {
    this.props.problemDescription = problemDescription
    this.touch()
  }

  set diagnosis(diagnosis: string | null) {
    this.props.diagnosis = diagnosis
    this.touch()
  }

  set solution(solution: string | null) {
    this.props.solution = solution
    this.touch()
  }

  set estimatedDate(estimatedDate: Date | null) {
    this.props.estimatedDate = estimatedDate
    this.touch()
  }

  set estimatedCost(cost: number | null) {
    this.props.estimatedCost = cost
    this.touch()
  }

  set finalCost(cost: number | null) {
    this.props.finalCost = cost
    this.touch()
  }

  set discount(discount: number) {
    this.props.discount = discount
    this.touch()
  }

  set internalNotes(internalNotes: string | null) {
    this.props.internalNotes = internalNotes
    this.touch()
  }

  set customerNotes(customerNotes: string | null) {
    this.props.customerNotes = customerNotes
    this.touch()
  }

  set items(items: ServiceOrderItemList) {
    this.props.items = items
    this.touch()
  }

  // The repository persists the items the list tracks as added or removed
  addItem(item: ServiceOrderItem) {
    this.props.items.add(item)
    this.touch()
  }

  removeItem(item: ServiceOrderItem) {
    this.props.items.remove(item)
    this.touch()
  }

  registerCustomerNotice() {
    this.props.customerNotifiedAt = new Date()
    this.touch()
  }

  static create(
    props: Optional<
      ServiceOrderProps,
      | 'status'
      | 'priority'
      | 'items'
      | 'discount'
      | 'warrantyDays'
      | 'customerNotifiedAt'
      | 'entryDate'
      | 'createdAt'
    >,
    id?: UniqueEntityID,
  ) {
    const serviceOrder = new ServiceOrder(
      {
        ...props,
        status: props.status ?? 'OPEN',
        priority: props.priority ?? 'NORMAL',
        items: props.items ?? new ServiceOrderItemList(),
        discount: props.discount ?? 0,
        warrantyDays: props.warrantyDays ?? 90,
        customerNotifiedAt: props.customerNotifiedAt ?? null,
        entryDate: props.entryDate ?? new Date(),
        createdAt: props.createdAt ?? new Date(),
      },
      id,
    )

    const isNewServiceOrder = !id

    if (isNewServiceOrder) {
      serviceOrder.addDomainEvent(new ServiceOrderCreatedEvent(serviceOrder))
    }

    return serviceOrder
  }
}

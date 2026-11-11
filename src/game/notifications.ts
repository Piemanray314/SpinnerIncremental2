import type { GameState, Notifications, NotificationGroup } from './types'

export const NOTIFICATION_GROUPS = ['inventorySlots', 'inventoryWheels', 'buildSlots', 'buildWheels'] as const
export const freshNotifications = (): Notifications => ({ inventorySlots: [], inventoryWheels: [], buildSlots: [], buildWheels: [], slotcha: false })
export function notifyOwned(state: GameState, slots: readonly string[], wheels: readonly string[]): void {
  const append = (group: NotificationGroup, ids: readonly string[]) => { if (ids.length) state.notifications[group] = [...new Set([...state.notifications[group], ...ids])] }
  append('inventorySlots', slots); append('inventoryWheels', wheels)
  append('buildSlots', slots.filter(id => state.inventory.includes(id))); append('buildWheels', wheels)
}
export const unread = (state: GameState, group: NotificationGroup, id?: string) => state.showNotifications && (id === undefined ? state.notifications[group].length > 0 : state.notifications[group].includes(id))
export const screenUnread = (state: GameState, screen: string) => state.showNotifications && (screen === 'Inventory' ? state.notifications.inventorySlots.length + state.notifications.inventoryWheels.length > 0 : screen === 'Build' ? state.notifications.buildSlots.length + state.notifications.buildWheels.length > 0 : screen === 'Slotcha' && state.notifications.slotcha)

const INVENTORY_GROUPS = Object.freeze(['inventorySlots','inventoryWheels'] as const), BUILD_GROUPS = Object.freeze(['buildSlots','buildWheels'] as const)
export const notificationGroupsFor=(context:'Inventory'|'Build'): readonly NotificationGroup[]=>context==='Inventory'?INVENTORY_GROUPS:BUILD_GROUPS

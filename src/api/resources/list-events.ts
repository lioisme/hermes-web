import { endpoints } from '../endpoints'

export type ListEventTopic = 'calls' | 'wallet' | 'credentials'

export const listEventsApi = {
  path(topic: ListEventTopic, admin = false, instanceUid?: string): string {
    const path = admin ? endpoints.adminEvents(topic) : endpoints.events(topic)
    return instanceUid && admin && topic === 'credentials'
      ? `${path}?instance_uid=${encodeURIComponent(instanceUid)}`
      : path
  },
}

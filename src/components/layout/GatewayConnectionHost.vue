<script setup lang="ts">
/**
 * 「连接网关」对话框的唯一宿主(OGANESSON_V1 T2.2):开关 = `stores/connection`。
 * 与 AnnouncementPopupHost 同级挂在应用壳(App.vue),任何路由(含登录页)下都能弹出 ——
 * 网关地址错了时登录态探测同样失败,用户进不了设置页,这里是设置页之外唯一的改址入口。
 */
import { t } from '@/locales'
import { useConnectionStore } from '@/stores/connection'
import { GatewayConnectionForm } from '@/lib/components'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

const connection = useConnectionStore()
</script>

<template>
  <Dialog
    :open="connection.dialogOpen"
    @update:open="connection.dialogOpen = $event"
  >
    <DialogContent data-testid="gateway-connection-dialog">
      <DialogHeader>
        <DialogTitle>{{ t('connection.unreachableTitle') }}</DialogTitle>
        <DialogDescription>{{ t('connection.unreachableDescription') }}</DialogDescription>
      </DialogHeader>
      <GatewayConnectionForm />
      <DialogFooter>
        <Button
          variant="outline"
          type="button"
          @click="connection.dialogOpen = false"
        >
          {{ t('common.close') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

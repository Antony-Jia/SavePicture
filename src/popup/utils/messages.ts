import type { RuntimeResponse } from '../../types';

export async function sendRuntimeMessage<T>(message: unknown): Promise<T> {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
    throw new Error('当前环境不支持扩展消息通信');
  }

  return new Promise<T>((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: RuntimeResponse<T> | undefined) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message || '扩展后台通信失败'));
        return;
      }
      if (!response) {
        reject(new Error('后台服务无响应'));
        return;
      }
      if (!response.ok) {
        reject(new Error(response.error || '后台处理失败'));
        return;
      }
      resolve(response.data);
    });
  });
}

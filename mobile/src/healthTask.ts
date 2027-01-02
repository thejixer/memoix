import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { HEALTH_TASK, syncHealth } from './healthSync';

if (Platform.OS === 'android') {
  TaskManager.defineTask(HEALTH_TASK, async () => {
    try {
      const report = await syncHealth('scheduled');
      if (report?.outcome === 'failed') return BackgroundTask.BackgroundTaskResult.Failed;
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

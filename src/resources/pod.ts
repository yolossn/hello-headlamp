import { ApiProxy } from '@kinvolk/headlamp-plugin/lib';
import { ResourceClasses } from '@kinvolk/headlamp-plugin/lib/k8s';
import {
  // KubeObject,
  KubeObjectInterface,
} from '@kinvolk/headlamp-plugin/lib/k8s/cluster';

// Define the Pod spec interface (simplified)
interface PodSpec {
  containers: {
    name: string;
    image: string;
    ports?: { containerPort: number }[];
  }[];
  nodeName?: string;
  restartPolicy?: string;
}

// Define container status
interface ContainerStatus {
  name: string;
  ready: boolean;
  restartCount: number;
  state?: {
    running?: { startedAt: string };
    waiting?: { reason: string };
    terminated?: { reason: string; exitCode: number };
  };
}

// Define the Pod status interface
interface PodStatus {
  phase: string;
  conditions?: { type: string; status: string }[];
  containerStatuses?: ContainerStatus[];
  hostIP?: string;
  podIP?: string;
  startTime?: string;
}

// Define the full Pod interface
export interface MyPodInterface extends KubeObjectInterface {
  spec: PodSpec;
  status?: PodStatus;
}

export class MyPod extends ResourceClasses.Pod {
  static get detailsRoute(): string {
    return `/my-plugin/:namespace/pods/:name`;
  }

  get containerImages(): string[] {
    return this.jsonData.spec.containers.map(c => c.image);
  }

  get age(): string {
    const startTime = this.jsonData.status?.startTime;
    if (!startTime) return 'Unknown';

    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now.getTime() - start.getTime();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }

  async restart(cluster: string): Promise<void> {
    const url = `/api/v1/namespaces/${this.metadata.namespace}/pods/${this.metadata.name}/restart`;
    await ApiProxy.request(url, {
      cluster: cluster,
      method: 'POST',
    });
  }
}

// Create the custom Pod class
// export class MyPod extends KubeObject<MyPodInterface> {
//     // Required static properties for Kubernetes API
//     static apiVersion = 'v1';
//     static apiName = 'pods';
//     static kind = 'Pod';
//     static isNamespaced = true;

//     // Helper: Get container images
//     get containerImages(): string[] {
//         return this.jsonData.spec.containers.map(c => c.image);
//     }

//     static get detailsRoute(): string {
//         return `/my-plugin/:namespace/pods/:name`;
//     }

//     // Helper: Get pod age in human-readable format
//     get age(): string {
//         const startTime = this.jsonData.status?.startTime;
//         if (!startTime) return 'Unknown';

//         const start = new Date(startTime);
//         const now = new Date();
//         const diffMs = now.getTime() - start.getTime();

//         const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
//         const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
//         const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

//         if (days > 0) return `${days}d ${hours}h`;
//         if (hours > 0) return `${hours}h ${minutes}m`;
//         return `${minutes}m`;
//     }

//     // Method to evict a pod
//     async evict(cluster: string): Promise<void> {
//         const url = `/api/v1/namespaces/${this.metadata.namespace}/pods/${this.metadata.name}/eviction`;
//         await ApiProxy.request(url, {
//             cluster: cluster,
//             method: 'POST',
//             headers: {
//                 'Content-Type': 'application/json',
//             },
//             body: JSON.stringify({
//                 apiVersion: 'policy/v1',
//                 kind: 'Eviction',
//                 metadata: {
//                     name: this.metadata.name,
//                     namespace: this.metadata.namespace,
//                 },
//             }),
//         });
//     }

// }

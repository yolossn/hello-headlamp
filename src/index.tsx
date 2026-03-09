/*
 * Copyright 2025 The Kubernetes Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// import { ApiProxy, K8s, registerRoute, registerSidebarEntry } from '@kinvolk/headlamp-plugin/lib';
// import { SectionBox } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
// import { getCluster } from '@kinvolk/headlamp-plugin/lib/Utils';
// import {
//     Link,
//     Typography,
//     Box,
//     CircularProgress,
//     Paper,
//     Button,
// } from '@mui/material';
// import { useState, useEffect } from 'react';

// Below are some imports you may want to use.
//   See README.md for links to plugin development documentation.
// import { Headlamp, K8s, useTranslation } from '@kinvolk/headlamp-plugin/lib';
// import { SectionBox } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
// import { K8s } from '@kinvolk/headlamp-plugin/lib/K8s';
// import { Typography } from '@mui/material';

// ========== Cluster View Pages ==========

import { Icon } from '@iconify/react';
import {
  ApiProxy,
  K8s,
  registerAppTheme,
  registerKindIcon,
  registerPluginSettings,
  registerRoute,
  registerSidebarEntry,
} from '@kinvolk/headlamp-plugin/lib';
import {
  registerDetailsViewHeaderAction,
  registerDetailsViewSectionsProcessor,
  registerResourceTableColumnsProcessor,
} from '@kinvolk/headlamp-plugin/lib';
import { AppLogoProps, registerAppLogo } from '@kinvolk/headlamp-plugin/lib';
import { registerMapSource } from '@kinvolk/headlamp-plugin/lib';
import {
  ActionButton,
  ResourceListView,
  SectionBox,
  SimpleTable,
} from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { DetailsGrid } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Link } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { ResourceTableColumn } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import Pod from '@kinvolk/headlamp-plugin/lib/K8s/pod';
import { getCluster } from '@kinvolk/headlamp-plugin/lib/Utils';
import { Box, Chip, CircularProgress, Paper, Snackbar, Typography } from '@mui/material';
import { Tooltip } from '@mui/material';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useTheme } from '@mui/material';
import { useEffect, useState } from 'react';
import { useMemo } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { DEFAULT_CONFIG, store } from './config';
import { MyPod } from './resources/pod';
import HelloHeadlampSettings from './settings'; // ← add

// ... your existing registerRoute / registerSidebarEntry calls ...

const myPodSource = {
  id: 'hello-headlamp-pods',
  label: 'My Pods',
  useData() {
    const [pods] = MyPod.useList();

    return useMemo(() => {
      // Return null while loading — the map will show a spinner
      if (!pods) return null;

      const nodes = pods.map(pod => ({
        id: `MyPod-${pod.metadata.uid}`, // Must be unique; uid is a safe choice
        kubeObject: pod, // Tells the map this node is a Kubernetes resource
      }));

      return { nodes };
    }, [pods]);
  },
};

registerMapSource(myPodSource);

registerKindIcon('Pod', {
  icon: <Icon icon="mdi:kubernetes" width="100%" height="100%" />,
});

function ChristmasLogo({ logoType }: AppLogoProps) {
  const style = {
    background: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 4,
    padding: '2px 8px',
  };

  if (logoType === 'small') {
    return <span style={{ ...style, fontSize: '1.4rem', padding: '2px 4px' }}>🎄</span>;
  }

  return (
    <span style={{ ...style, fontSize: '1.1rem', fontWeight: 700, letterSpacing: '0.02em' }}>
      🎄 Headlamp
    </span>
  );
}

registerAppLogo(ChristmasLogo);

registerAppTheme({
  name: 'Christmas',
  base: 'light',

  // Christmas red for interactive elements — buttons, links, active states
  primary: '#c0392b',
  secondary: '#f9e79f',

  text: {
    primary: '#212121',
  },
  link: {
    color: '#c0392b',
  },

  background: {
    default: '#fafafa',
    surface: '#ffffff',
    muted: '#fdf6e3',
  },

  // Deep Christmas green sidebar with red active highlight
  sidebar: {
    background: '#1b5e20',
    color: '#c8e6c9',
    selectedBackground: '#c0392b',
    selectedColor: '#ffffff',
    actionBackground: '#145214',
  },

  navbar: {
    background: '#1b5e20',
    color: '#f1f8e9',
  },

  radius: 8,
  buttonTextTransform: 'none',
});

// Component to show details of a selected namespace
function NamespaceDetail({ namespace }: { namespace: string }) {
  const [ns, nsError] = K8s.ResourceClasses.Namespace.useGet(namespace);

  if (!ns && !nsError) {
    return <CircularProgress size={20} />;
  }

  if (nsError) {
    return <Typography color="error">Namespace not found</Typography>;
  }

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6">{ns.metadata.name}</Typography>
      <Typography color="text.secondary">Status: {ns.status?.phase}</Typography>
      <Typography color="text.secondary">
        Created: {new Date(ns.metadata.creationTimestamp).toLocaleString()}
      </Typography>
      <Typography color="text.secondary">
        Labels: {Object.keys(ns.metadata.labels || {}).length}
      </Typography>
    </Paper>
  );
}

function OverviewPage() {
  const cluster = getCluster();
  const [selectedNamespace, setSelectedNamespace] = useState<string | null>(null);
  const [versionInfo, setVersionInfo] = useState<{ gitVersion?: string } | null>(null);

  // Fetch all namespaces using useList()
  const [namespaces, namespacesError] = K8s.ResourceClasses.Namespace.useList();

  // Fetch API server version using ApiProxy
  useEffect(() => {
    async function fetchVersion() {
      if (!cluster) return;

      try {
        const response = await ApiProxy.request('/version', {
          cluster: cluster,
        });
        setVersionInfo(response);
      } catch (err) {
        // Silently fail - version info is optional
        console.error('Failed to fetch version:', err);
      }
    }

    fetchVersion();
  }, [cluster]);

  if (!namespaces && !namespacesError) {
    return (
      <SectionBox title="Plugin Overview">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <CircularProgress size={20} />
          <Typography>Loading namespaces...</Typography>
        </Box>
      </SectionBox>
    );
  }

  if (namespacesError) {
    return (
      <SectionBox title="Plugin Overview">
        <Typography color="error">Error loading namespaces: {namespacesError.message}</Typography>
      </SectionBox>
    );
  }

  return (
    <SectionBox title="Plugin Overview">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        <Typography>Current cluster:</Typography>
        {cluster ? <>{cluster}</> : <>{'N/A'}</>}
      </Box>

      {/* API Server Version Info - added using ApiProxy */}
      {versionInfo?.gitVersion && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" color="text.secondary">
            API Server Version: {versionInfo.gitVersion}
          </Typography>
        </Box>
      )}

      <Typography variant="h6" sx={{ mb: 1 }}>
        Namespaces ({namespaces?.length || 0})
      </Typography>

      {/* Namespace buttons - click to see details */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        {namespaces?.slice(0, 5).map(ns => (
          <Button
            key={ns.metadata.name}
            variant={selectedNamespace === ns.metadata.name ? 'contained' : 'outlined'}
            size="small"
            onClick={() => setSelectedNamespace(ns.metadata.name)}
          >
            {ns.metadata.name}
          </Button>
        ))}
      </Box>

      {/* Show details when a namespace is selected */}
      {selectedNamespace && <NamespaceDetail namespace={selectedNamespace} />}
    </SectionBox>
  );
}

function SettingsPage() {
  return (
    <SectionBox title="Plugin Settings">
      <Typography>Configure your plugin settings here.</Typography>
    </SectionBox>
  );
}

registerRoute({
  path: '/my-plugin',
  sidebar: 'my-plugin-overview',
  component: OverviewPage,
  exact: true,
});

registerRoute({
  path: '/my-plugin/settings',
  name: 'Plugin Settings',
  exact: true,
  sidebar: 'my-plugin-settings',
  component: SettingsPage,
});

registerSidebarEntry({
  name: 'my-plugin',
  label: 'My Plugin',
  icon: 'mdi:new-box',
  url: '/my-plugin',
});

registerSidebarEntry({
  parent: 'my-plugin',
  name: 'my-plugin-overview',
  label: 'Overview',
  url: '/my-plugin',
});

registerSidebarEntry({
  parent: 'my-plugin',
  name: 'my-plugin-settings',
  label: 'Settings',
  url: '/my-plugin/settings',
});

// List Page
function MyPodsPage() {
  const cluster = getCluster();

  return (
    <ResourceListView
      title="My Pods"
      resourceClass={MyPod}
      columns={[
        {
          id: 'name',
          label: 'Name',
          getValue: (pod: MyPod) => pod.metadata.name,
          render: (pod: MyPod) => (
            <Link
              to={`/c/${cluster}/my-plugin/${pod.metadata.namespace}/pods/${pod.metadata.name}`}
            >
              {pod.metadata.name}
            </Link>
          ),
        },
        'namespace',
        {
          id: 'phase',
          label: 'Phase',
          getValue: (pod: MyPod) => pod.jsonData.status?.phase || 'Unknown',
          filterVariant: 'multi-select',
          render: (pod: MyPod) => {
            const phase = pod.jsonData.status?.phase;
            const colorMap: { [key: string]: 'success' | 'error' | 'warning' | 'default' } = {
              Running: 'success',
              Failed: 'error',
              Pending: 'warning',
            };
            return (
              <Chip
                label={phase || 'Unknown'}
                color={colorMap[phase || ''] || 'default'}
                size="small"
              />
            );
          },
        },
        {
          id: 'containerImages',
          label: 'Container Images',
          getValue: (pod: MyPod) => pod.containerImages?.join(', ') || '-',
        },
        {
          id: 'age',
          label: 'Age',
          getValue: (pod: MyPod) => pod.age,
        },
      ]}
    />
  );
}

// Detail Page
function MyPodDetailPage() {
  const params = useParams<{ name: string; namespace?: string }>();
  const { name, namespace } = params;
  const history = useHistory();
  const cluster = getCluster();
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string }>({
    open: false,
    message: '',
  });

  const handleEvict = async (pod: MyPod) => {
    if (!cluster) {
      setSnackbar({ open: true, message: 'No cluster selected' });
      return;
    }
    try {
      await pod.evict();
      setSnackbar({ open: true, message: `Evicting ${pod.metadata.name}...` });
      setTimeout(() => {
        history.push(`/c/${cluster}/my-plugin/pods`);
      }, 1000);
    } catch (err: any) {
      setSnackbar({ open: true, message: `Error: ${err.message}` });
    }
  };

  return (
    <>
      <DetailsGrid
        resourceType={MyPod}
        name={name}
        namespace={namespace}
        backLink={`/c/${cluster}/my-plugin/pods`}
        actions={pod => {
          if (!pod) return [];

          return [
            {
              id: 'evict-pod',
              action: (
                <ActionButton
                  description="Evict Pod"
                  icon="mdi:delete-outline"
                  onClick={() => {
                    if (
                      window.confirm(`Are you sure you want to evict pod "${pod.metadata.name}"?`)
                    ) {
                      handleEvict(pod);
                    }
                  }}
                />
              ),
            },
          ];
        }}
        extraInfo={pod => {
          if (!pod) return [];

          return [
            {
              name: 'Phase',
              value: (
                <Chip
                  label={pod.jsonData.status?.phase || 'Unknown'}
                  color={
                    pod.jsonData.status?.phase === 'Running'
                      ? 'success'
                      : pod.jsonData.status?.phase === 'Failed'
                      ? 'error'
                      : pod.jsonData.status?.phase === 'Pending'
                      ? 'warning'
                      : 'default'
                  }
                  size="small"
                />
              ),
            },
            {
              name: 'Node',
              value: pod.jsonData.spec.nodeName || 'Not assigned',
            },
            {
              name: 'Pod IP',
              value: pod.jsonData.status?.podIP || 'Not assigned',
            },
          ];
        }}
        extraSections={pod => {
          if (!pod) return [];

          return [
            {
              id: 'my-plugin-pod-containers',
              section: (
                <SectionBox title="Containers">
                  <SimpleTable
                    data={pod.jsonData.spec.containers}
                    columns={[
                      { label: 'Name', getter: container => container.name },
                      { label: 'Image', getter: container => container.image },
                      {
                        label: 'Ports',
                        getter: container =>
                          container.ports?.map(p => p.containerPort).join(', ') || '-',
                      },
                    ]}
                  />
                </SectionBox>
              ),
            },
          ];
        }}
      />
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        message={snackbar.message}
      />
    </>
  );
}

registerRoute({
  path: '/my-plugin/:namespace/pods/:name',
  sidebar: 'my-plugin-pods', // Detail pages typically don't have sidebar entries
  component: MyPodDetailPage,
});

// Register the route for the Pods page
registerRoute({
  path: '/my-plugin/pods',
  sidebar: 'my-plugin-pods',
  component: MyPodsPage,
  exact: true,
});

// Add the Pods page to the sidebar (add this to your existing sidebar entries)
registerSidebarEntry({
  parent: 'my-plugin',
  name: 'my-plugin-pods',
  label: 'Pods',
  url: '/my-plugin/pods',
});

function ContainerImagesCell({ pod }: { pod: Pod }) {
  const theme = useTheme();
  const images = pod.spec.containers.map(c => c.image);

  return (
    <Tooltip
      title={images.join('\n')}
      placement="bottom-start"
      componentsProps={{
        tooltip: {
          sx: {
            bgcolor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            fontSize: '0.8rem',
            whiteSpace: 'pre-line',
          },
        },
      }}
    >
      <Typography noWrap style={{ maxWidth: 240, fontSize: 'inherit' }}>
        {images[0]}
        {images.length > 1 ? ` (+${images.length - 1} more)` : ''}
      </Typography>
    </Tooltip>
  );
}

registerResourceTableColumnsProcessor(function addContainerImagesColumn({ id, columns }) {
  // Only modify the built-in Pods list table.
  // The table ID follows the convention: headlamp-<plural-resource-name>
  if (id !== 'headlamp-pods') {
    return columns;
  }

  const ageIndex = columns.findIndex(
    col =>
      col === 'age' || (typeof col === 'object' && col !== null && 'id' in col && col.id === 'age')
  );

  const containerImagesColumn: ResourceTableColumn<Pod> = {
    id: 'hello-headlamp-container-images',
    label: 'Container Images',
    getValue: (pod: Pod) => pod.spec.containers.map(c => c.image).join(', '),
    render: (pod: Pod) => {
      return <ContainerImagesCell pod={pod} />;
    },
  };
  const podColumns = columns as ResourceTableColumn<Pod>[];
  if (ageIndex >= 0) {
    podColumns.splice(ageIndex, 0, containerImagesColumn);
  } else {
    podColumns.push(containerImagesColumn);
  }
  return columns;
});

function ImageDetailsAction({ item }: { item: any }) {
  const [open, setOpen] = useState(false);
  const useConf = store.useConfig();
  const savedConfig = useConf();
  const config = { ...DEFAULT_CONFIG, ...savedConfig };

  if (!item || item.kind !== 'Pod') {
    return null;
  }

  if (!config.showImageDetails) {
    return null;
  }

  const containers: Array<{
    name: string;
    image: string;
    imagePullPolicy?: string;
  }> = item.spec?.containers || [];

  return (
    <>
      <ActionButton
        description="Image Details"
        icon="mdi:image-search-outline"
        onClick={() => setOpen(true)}
      />
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Container Images — {item.metadata?.name}</DialogTitle>
        <DialogContent>
          <SimpleTable
            data={containers}
            columns={[
              { label: 'Container', getter: c => c.name },
              { label: 'Image', getter: c => c.image },
              {
                label: 'Pull Policy',
                getter: c => c.imagePullPolicy || 'IfNotPresent (default)',
              },
            ]}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

registerDetailsViewHeaderAction(ImageDetailsAction);

function ContainerResourcesSectionContent({
  resource,
}: {
  resource: { jsonData?: { spec?: { containers?: Array<Record<string, unknown>> } } };
}) {
  const containers: Array<{
    name: string;
    cpuRequest: string;
    cpuLimit: string;
    memoryRequest: string;
    memoryLimit: string;
  }> = (resource?.jsonData?.spec?.containers ?? []).map((c: any) => ({
    name: c.name,
    cpuRequest: c.resources?.requests?.cpu ?? '—',
    cpuLimit: c.resources?.limits?.cpu ?? '—',
    memoryRequest: c.resources?.requests?.memory ?? '—',
    memoryLimit: c.resources?.limits?.memory ?? '—',
  }));
  return (
    <SectionBox title="Container Resources">
      <SimpleTable
        data={containers}
        columns={[
          { label: 'Container', getter: (c: { name: string }) => c.name ?? '—' },
          { label: 'CPU Request', getter: (c: { cpuRequest: string }) => c.cpuRequest ?? '—' },
          { label: 'CPU Limit', getter: (c: { cpuLimit: string }) => c.cpuLimit ?? '—' },
          {
            label: 'Memory Request',
            getter: (c: { memoryRequest: string }) => c.memoryRequest ?? '—',
          },
          { label: 'Memory Limit', getter: (c: { memoryLimit: string }) => c.memoryLimit ?? '—' },
        ]}
      />
    </SectionBox>
  );
}

registerDetailsViewSectionsProcessor(function addContainerResourcesSection(resource, sections) {
  if (!resource || resource.kind !== 'Pod') {
    return sections;
  }

  const sectionId = 'hello-headlamp-container-resources';
  if (sections.some(s => typeof s === 'object' && s !== null && 'id' in s && s.id === sectionId)) {
    return sections;
  }

  const newSection = {
    id: sectionId,
    section: <ContainerResourcesSectionContent resource={resource} />,
  };

  const hasId = (s: (typeof sections)[number]): s is { id: string } =>
    typeof s === 'object' && s !== null && 'id' in s;
  const podContainersIdx = sections.findIndex(s => hasId(s) && s.id === 'headlamp.pod-containers');

  if (podContainersIdx === -1) {
    return [...sections, newSection];
  }

  const updated = [...sections];
  updated.splice(podContainersIdx + 1, 0, newSection);
  return updated;
});

registerPluginSettings('hello-headlamp', HelloHeadlampSettings, true);

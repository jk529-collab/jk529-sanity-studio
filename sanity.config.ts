import {defineConfig} from 'sanity'
import {presentationTool} from 'sanity/presentation'
import {structureTool} from 'sanity/structure'
import {defaultDocumentNode, structure} from './src/structure'
import {previewResolve} from './src/preview'
import {schemaTypes} from './src/schemaTypes'
import './src/bfy-canvas/studio.css'
import './src/studio.css'

const previewOrigin = 'https://info.jk529.com.tw'
const apexOrigin = 'https://jk529.com.tw'

export default defineConfig({
  name: 'jk529-studio',
  title: 'JK529 內容工作台',
  projectId: 'qn9shm4c',
  dataset: 'production',
  plugins: [
    structureTool({structure, defaultDocumentNode}),
    presentationTool({
      name: 'draft-preview',
      title: '預覽草稿',
      resolve: previewResolve,
      previewUrl: {
        initial: previewOrigin,
        previewMode: {enable: '/api/draft-mode/enable', disable: '/api/draft-mode/disable'},
      },
      allowOrigins: [previewOrigin, apexOrigin, 'http://localhost:4321'],
    }),
  ],
  schema: {
    types: schemaTypes,
    templates: (prev) => [
      ...prev,
      {
        id: 'sitePage-info',
        title: '子域頁面',
        schemaType: 'sitePage',
        value: {siteChannel: 'info'},
      },
      {
        id: 'sitePage-apex',
        title: '主域頁面',
        schemaType: 'sitePage',
        value: {siteChannel: 'apex'},
      },
      {
        id: 'article-info',
        title: '子域文章',
        schemaType: 'article',
        value: {siteChannel: 'info'},
      },
      {
        id: 'article-apex',
        title: '主域文章',
        schemaType: 'article',
        value: {siteChannel: 'apex'},
      },
    ],
  },
  vite: (config: any) => ({
    ...config,
    server: {
      ...config.server,
      allowedHosts: [
        '3333-iuh4uqqgqyitg9rkbarf4-51195bad.sg1.manus.computer',
        '3333-ihufyzmtdora8qc3wmr0n-a3a210a4.sg2.manus.computer',
      ],
    },
  }),
})

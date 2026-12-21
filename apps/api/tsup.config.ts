import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  clean: true,
  sourcemap: true,
  // Os pacotes do monorepo são código TypeScript e entram no pacote final. O Node não resolve
  // as importações deles sozinho. As dependências do npm continuam de fora, como é o padrão do tsup.
  noExternal: [/@coroinha\//],
})

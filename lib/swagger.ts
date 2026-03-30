import { createSwaggerSpec } from 'next-swagger-doc';

export const getApiDocs = async () => {
  const spec = createSwaggerSpec({
    apiFolder: 'app/api',
    schema: {
      type: 'object',
      properties: {
        info: {
          title: 'Nexus Pharmacy API',
          version: '1.0',
        },
      },
    },
  });
  return spec;
};

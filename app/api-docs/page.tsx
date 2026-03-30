import { getApiDocs } from '@/lib/swagger';
import ReactSwagger from '@/components/ReactSwagger';

export default async function ApiDocsPage() {
  const spec = await getApiDocs();
  return (
    <section className="container">
      <ReactSwagger spec={spec} />
    </section>
  );
}

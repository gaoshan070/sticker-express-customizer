import {useEffect, useState} from 'react';
import {
  reactExtension,
  useApi,
  AdminAction,
  BlockStack,
  Button,
  Text,
  Image,
  Link,
} from '@shopify/ui-extensions-react/admin';
import { getOrderInfo } from './utils';

const TARGET = 'admin.order-details.action.render';
const pdf = /\.pdf$/i;
const image = /\.(?:png|jpe?g|gif|webp|avif)$/i;

type OrderLine = {id: string; name: string; customAttributes: {key: string; value: string | null}[]};
type Artwork = {shop: string; lines: {id: string; name: string; files: string[]}[]};

function filesForLine({id, name, customAttributes}: OrderLine) {
  const files = new Set<string>();
  for (const {key, value} of customAttributes) {
    const images = key === '_custom-images' || key === 'custom-images';
    if ((!images && key !== '_custom-pdf' && key !== 'custom-pdf') || !value) continue;
    for (const entry of value.split(',')) {
      const file = entry.trim();
      if (/[/\\:?#%]/.test(file) || Array.from(file).some(char => char.charCodeAt(0) < 32) || !(pdf.test(file) || (images && image.test(file)))) continue;
      files.add(file);
    }
  }
  return {id, name, files: Array.from(files)};
}

export default reactExtension(TARGET, () => <App />);

function App() {
  const {i18n, close, data} = useApi(TARGET);
  const orderId = data.selected[0]?.id;
  const [artwork, setArtwork] = useState<Artwork | null>();

  useEffect(() => {
    if (!orderId) {
      setArtwork(null);
      return;
    }
    let active = true;
    setArtwork(undefined);
    getOrderInfo(orderId).then(({shop, lines}) => {
      if (!active) return;
      if (typeof shop !== 'string' || !/^[a-z0-9-]+\.myshopify\.com$/i.test(shop)) {
        setArtwork(null);
        return;
      }
      setArtwork({shop, lines: lines.map(filesForLine).filter(line => line.files.length > 0)});
    }).catch(() => { if (active) setArtwork(null); });
    return () => { active = false; };
  }, [orderId]);
  

  return (
    <AdminAction primaryAction={<Button onPress={close}>{i18n.translate('close')}</Button>}>
      <BlockStack>
        {artwork === undefined && <Text>{i18n.translate('loading')}</Text>}
        {artwork === null && <Text>{i18n.translate('unavailable')}</Text>}
        {artwork?.lines.length === 0 && <Text>{i18n.translate('empty')}</Text>}
        {artwork?.lines.map(line => (
          <BlockStack key={line.id}>
            <Text fontWeight="bold">{line.name}</Text>
            {line.files.map((file, index) => {
              const base = `https://${artwork.shop}/apps/api/uploads/`;
              const filename = encodeURIComponent(file);
              return pdf.test(file)
                ? <Link key={file} href={`${base}download/${filename}?lineItemId=${encodeURIComponent(line.id)}`} target="_blank">{i18n.translate('downloadPdf')}</Link>
                : <Image key={file} source={`${base}${filename}`} alt={i18n.translate('imageAlt', {item: line.name, number: index + 1})} />;
            })}
          </BlockStack>
        ))}
      </BlockStack>
    </AdminAction>
  );
}
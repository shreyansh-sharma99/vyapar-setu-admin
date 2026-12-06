import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, PageHeader, Spinner } from '@/components/ui';
import { useCatalogOptions } from '@/utility/catalogOptions';
import { createProduct, resetProductStatus, clearProductToast } from './services/productSlice';
import ProductForm from './components/ProductForm';
import ToastStack from './components/ToastStack';
import { catalogPath, useToasts } from './utils/productUtils';

export default function CreateProduct({ itemType = 'goods' }) {
  const label = itemType === 'service' ? 'Service' : 'Product';
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { toasts, showToast } = useToasts(4500);

  // dropdown names: one shared, cached call (GET /lookups/catalog-options)
  const { categories, subcategories, brands, manufacturers, loading: optionsLoading } = useCatalogOptions();
  const { loading, error } = useSelector((state) => state.product);

  useEffect(() => {
    dispatch(resetProductStatus());
  }, [dispatch]);

  const handleSubmit = async (payload) => {
    const result = await dispatch(createProduct(payload));
    dispatch(clearProductToast());
    if (createProduct.fulfilled.match(result)) {
      dispatch(resetProductStatus());
      navigate(catalogPath(itemType), { state: { message: `${label} created successfully.`, color: 'success' } });
    } else {
      showToast(result.payload || `Failed to create ${label.toLowerCase()}.`, 'danger');
    }
  };

  const isLoading = optionsLoading;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`Create ${label}`}
        actions={
          <Button variant="secondary" startIcon={<ArrowLeft />} onClick={() => navigate(-1)}>
            Back
          </Button>
        }
      />
      {isLoading ? (
        <Card>
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner label="Loading form data..." />
          </div>
        </Card>
      ) : (
        <ProductForm
          mode="create"
          itemType={itemType}
          categories={categories || []}
          brands={brands || []}
          manufacturers={manufacturers || []}
          subcategoryOptions={subcategories}
          submitting={loading}
          error={error}
          onSubmit={handleSubmit}
        />
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}

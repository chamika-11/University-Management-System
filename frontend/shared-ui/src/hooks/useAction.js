import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/overlays';
import { parseError } from '../utils/errorParser';

/**
 * useMutation with the portals' conventions: invalidate the given query keys
 * on success, and show a success or error toast.
 *
 *   const save = useAction(api.users.update, { invalidate: [['users']], success: 'User saved' });
 *   save.mutate(args)
 *
 * mutationFn receives a single argument; pass an object for several values.
 */
export function useAction(mutationFn, { invalidate = [], success, onSuccess, silent = false } = {}) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: async (data, vars) => {
      await Promise.all(invalidate.map((queryKey) => qc.invalidateQueries({ queryKey })));
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
      onSuccess?.(data, vars);
    },
    onError: (err) => {
      if (!silent) toast.error(parseError(err));
    },
  });
}

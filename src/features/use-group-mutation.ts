import { useMutation, useQueryClient } from '@tanstack/react-query';

/**
 * A change to one group's data. Afterwards the group's lists and the public page are read again,
 * so every screen shows the change.
 */
export function useGroupMutation<TInput, TResult>(groupId: string, run: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['g', groupId] }),
        client.invalidateQueries({ queryKey: ['groups'] }),
        client.invalidateQueries({ queryKey: ['public'] }),
      ]);
    },
  });
}

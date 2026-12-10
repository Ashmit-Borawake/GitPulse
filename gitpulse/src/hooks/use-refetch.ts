import { useQueryClient } from '@tanstack/react-query';

export const useRefetch = () => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.refetchQueries({
        queryKey: ['projects'],
      }),
      queryClient.refetchQueries({
        queryKey: ['questions'],
      }),
    ]);
  };
};

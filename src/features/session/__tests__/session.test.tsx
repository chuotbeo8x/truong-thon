import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

import type { User } from '@/data';

import { keys } from '../../keys';
import { useAuthSync, useCurrentUser, useSignOut } from '../session';

let mockUser: User | null = null;
const mockCurrentUser = jest.fn(async () => mockUser);
const mockSignOut = jest.fn(async () => {});
let authListener: (() => void) | null = null;
const mockUnsubscribe = jest.fn();

jest.mock('@/data', () => ({
  data: {
    kind: 'server',
    currentUser: () => mockCurrentUser(),
    signIn: jest.fn(),
    signOut: () => mockSignOut(),
    subscribeAuth: (onChange: () => void) => {
      authListener = onChange;
      return () => mockUnsubscribe();
    },
  },
}));

const mockOutboxClear = jest.fn(async () => {});
jest.mock('../../offline/offline', () => ({
  outbox: { clear: () => mockOutboxClear() },
}));

const mockClearReturnTo = jest.fn(async () => {});
jest.mock('../return-to', () => ({
  clearReturnTo: () => mockClearReturnTo(),
}));

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
}

async function flushQueries() {
  await act(async () => {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await Promise.resolve();
  });
}

function Harness({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <AuthSyncBridge />
      {children}
    </QueryClientProvider>
  );
}

function AuthSyncBridge() {
  useAuthSync();
  return null;
}

const NO_USER_TEXT = 'no-user';
const PENDING_USER_TEXT = 'pending-user';
const SIGNED_OUT_TEXT = 'signed-out';

function CurrentUserProbe() {
  const me = useCurrentUser();
  const label = me.isPending ? PENDING_USER_TEXT : me.data ? `${me.data.id}:${me.data.name}` : NO_USER_TEXT;
  return <Text testID="me-state">{label}</Text>;
}

describe('session auth sync', () => {
  beforeEach(() => {
    mockUser = null;
    authListener = null;
    mockCurrentUser.mockClear();
    mockSignOut.mockClear();
    mockUnsubscribe.mockClear();
    mockOutboxClear.mockClear();
    mockClearReturnTo.mockClear();
  });

  it('does not orphan an in-flight public query when anonymous INITIAL_SESSION fires', async () => {
    const client = makeClient();
    let rejectPublic!: (err: Error) => void;
    const loadingText = 'loading';
    const errorText = 'error';
    const readyText = 'ready';

    function PublicProbe() {
      const page = useQuery({
        queryKey: keys.publicPage('tnxk'),
        queryFn: () =>
          new Promise<string>((_, reject) => {
            rejectPublic = reject;
          }),
      });
      const text = page.isPending ? loadingText : page.isError ? `${errorText}:${page.error.message}` : readyText;
      return <Text testID="public-state">{text}</Text>;
    }

    const view = await render(
      <Harness client={client}>
        <PublicProbe />
      </Harness>,
    );

    expect(screen.getByTestId('public-state').props.children).toBe(loadingText);

    await act(async () => {
      authListener?.();
    });
    await flushQueries();

    await act(async () => {
      rejectPublic(new Error('not_found'));
    });
    await flushQueries();

    expect(screen.getByTestId('public-state').props.children).toBe(`${errorText}:not_found`);
    expect(client.getQueryData(keys.me)).toBeNull();
    view.unmount();
    client.clear();
  });

  it('updates useCurrentUser in place and removes private queries on session expiry while keeping public caches', async () => {
    const client = makeClient();
    mockUser = { id: 'u1', name: 'Lan' };
    client.setQueryData(keys.groups, [{ id: 'g1' }]);
    client.setQueryData(keys.group('g1'), { id: 'g1' });
    client.setQueryData(keys.helperInvite('tok'), { token: 'tok' });
    client.setQueryData(keys.publicPage('tnxk'), { slug: 'tnxk' });
    client.setQueryData(['remembered-house', 'tnxk'], 'h1');

    const view = await render(
      <Harness client={client}>
        <CurrentUserProbe />
      </Harness>,
    );
    await flushQueries();

    expect(screen.getByTestId('me-state').props.children).toBe('u1:Lan');

    mockUser = null;
    await act(async () => {
      authListener?.();
    });
    await flushQueries();

    expect(screen.getByTestId('me-state').props.children).toBe(NO_USER_TEXT);
    expect(client.getQueryData(keys.groups)).toBeUndefined();
    expect(client.getQueryData(keys.group('g1'))).toBeUndefined();
    expect(client.getQueryData(keys.helperInvite('tok'))).toBeUndefined();
    expect(client.getQueryData(keys.publicPage('tnxk'))).toEqual({ slug: 'tnxk' });
    expect(client.getQueryData(['remembered-house', 'tnxk'])).toBe('h1');
    view.unmount();
    client.clear();
  });

  it('updates me, invalidates groups on sign-in, and clears prior private cache on account switch', async () => {
    const client = makeClient();
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    mockUser = null;

    const view = await render(
      <Harness client={client}>
        <CurrentUserProbe />
      </Harness>,
    );
    await flushQueries();

    expect(screen.getByTestId('me-state').props.children).toBe(NO_USER_TEXT);

    await act(async () => {
      authListener?.();
    });
    await flushQueries();

    // Sign in as u1
    mockUser = { id: 'u1', name: 'Lan' };
    await act(async () => {
      authListener?.();
    });
    await flushQueries();

    expect(screen.getByTestId('me-state').props.children).toBe('u1:Lan');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: keys.groups });

    client.setQueryData(keys.group('g1'), { id: 'g1' });
    client.setQueryData(keys.publicPage('tnxk'), { slug: 'tnxk' });
    invalidateSpy.mockClear();

    // Switch directly to u2 without explicit sign-out event
    mockUser = { id: 'u2', name: 'Binh' };
    await act(async () => {
      authListener?.();
    });
    await flushQueries();

    expect(screen.getByTestId('me-state').props.children).toBe('u2:Binh');
    expect(client.getQueryData(keys.group('g1'))).toBeUndefined();
    expect(client.getQueryData(keys.publicPage('tnxk'))).toEqual({ slug: 'tnxk' });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: keys.groups });
    view.unmount();
    client.clear();
  });

  it('signs out via useSignOut without cancelling public queries or detaching useCurrentUser', async () => {
    const client = makeClient();
    mockUser = { id: 'u1', name: 'Lan' };
    client.setQueryData(keys.groups, [{ id: 'g1' }]);
    client.setQueryData(keys.group('g1'), { id: 'g1' });
    client.setQueryData(keys.publicPage('tnxk'), { slug: 'tnxk' });

    function SignOutProbe() {
      const signOut = useSignOut();
      const label = signOut.isSuccess ? SIGNED_OUT_TEXT : NO_USER_TEXT;
      return (
        <>
          <CurrentUserProbe />
          <Pressable testID="sign-out-btn" onPress={() => signOut.mutate()}>
            <Text testID="sign-out-state">{label}</Text>
          </Pressable>
        </>
      );
    }

    const view = await render(
      <Harness client={client}>
        <SignOutProbe />
      </Harness>,
    );
    await flushQueries();

    expect(screen.getByTestId('me-state').props.children).toBe('u1:Lan');

    mockUser = null;
    await act(async () => {
      fireEvent.press(screen.getByTestId('sign-out-btn'));
    });
    await flushQueries();

    expect(mockOutboxClear).toHaveBeenCalledTimes(1);
    expect(mockClearReturnTo).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('me-state').props.children).toBe(NO_USER_TEXT);
    expect(screen.getByTestId('sign-out-state').props.children).toBe(SIGNED_OUT_TEXT);
    expect(client.getQueryData(keys.groups)).toBeUndefined();
    expect(client.getQueryData(keys.group('g1'))).toBeUndefined();
    expect(client.getQueryData(keys.publicPage('tnxk'))).toEqual({ slug: 'tnxk' });
    view.unmount();
    client.clear();
  });
});

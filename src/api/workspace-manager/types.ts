import type { ApolloCache, ApolloClient } from '@apollo/client';
import type { Modifier } from '@apollo/client/cache';

export type TWorkspaceCache = ApolloCache;
export type TWorkspaceClient = ApolloClient;
export type TCacheModifier<T> = Modifier<T>;

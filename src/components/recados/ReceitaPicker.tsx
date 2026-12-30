import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useState, useMemo } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { FileText } from '../ui/icons';
import { Notice } from '../ui/Notice';
import type { ArquivoReceita } from '../../services/medicamentos';
import { radius, spacing, useColors, type Palette } from '../../theme';
import { prepararPdf, prepararReceita } from '../../utils/receita';

interface ReceitaPickerProps {
  value: ArquivoReceita | null;
  onChange: (receita: ArquivoReceita | null) => void;
  error?: string | null;
  disabled?: boolean;
  /** Na edição a receita atual é mantida; trocar é opcional. */
  opcional?: boolean;
}

/** Anexo obrigatório da receita: foto (câmera ou galeria) ou PDF. */
export function ReceitaPicker({ value, onChange, error, disabled, opcional }: ReceitaPickerProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** Nome do PDF escolhido, só para exibir (não é enviado). */
  const [nomePdf, setNomePdf] = useState<string | null>(null);

  async function receber(result: ImagePicker.ImagePickerResult) {
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    try {
      onChange(await prepararReceita(asset.uri, asset.width, asset.height));
      setNomePdf(null);
    } catch {
      setMessage('Não foi possível preparar a foto. Tente outra imagem.');
    }
  }

  async function tirarFoto() {
    setMessage(null);
    setWorking(true);
    try {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        setMessage('Permita o acesso à câmera nas configurações do aparelho para fotografar a receita.');
        return;
      }
      await receber(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 }));
    } catch {
      setMessage('Não foi possível abrir a câmera neste aparelho.');
    } finally {
      setWorking(false);
    }
  }

  async function escolherDaGaleria() {
    setMessage(null);
    setWorking(true);
    try {
      // No iOS a leitura do original exige acesso à biblioteca; no Android o seletor do sistema basta.
      if (Platform.OS === 'ios') {
        const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissao.granted) {
          setMessage('Permita o acesso às fotos nas configurações do aparelho para anexar a receita.');
          return;
        }
      }
      await receber(
        await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: false })
      );
    } catch {
      setMessage('Não foi possível abrir a galeria.');
    } finally {
      setWorking(false);
    }
  }

  async function escolherPdf() {
    setMessage(null);
    setWorking(true);
    try {
      // A cópia no cache garante um file:// que o upload consegue ler (no Android vem content://).
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
      const asset = result.canceled ? null : result.assets?.[0];
      if (!asset) return;
      try {
        onChange(await prepararPdf(asset));
        setNomePdf(asset.name);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Não foi possível anexar o PDF.');
      }
    } catch {
      setMessage('Não foi possível abrir os arquivos.');
    } finally {
      setWorking(false);
    }
  }

  const bloqueado = disabled || working;
  const ehPdf = value?.type === 'application/pdf';

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{opcional ? 'Trocar a receita (opcional)' : 'Receita médica (obrigatória)'}</Text>
      {value ? (
        <View style={styles.preview}>
          {ehPdf ? (
            <View style={[styles.image, styles.pdf]}>
              <Icon icon={FileText} size="md" color="brandDark" />
            </View>
          ) : (
            <Image source={{ uri: value.uri }} style={styles.image} accessibilityLabel="Foto da receita anexada" />
          )}
          <View style={styles.flex}>
            <Text style={styles.ok}>{ehPdf ? 'PDF anexado' : 'Receita anexada'}</Text>
            {ehPdf && nomePdf ? (
              <Text style={styles.hint} numberOfLines={1} ellipsizeMode="middle">
                {nomePdf}
              </Text>
            ) : null}
          </View>
        </View>
      ) : (
        <Text style={styles.hint}>
          {opcional
            ? 'A receita já enviada será mantida. Anexe outra foto ou PDF só se quiser trocá-la.'
            : 'Tire uma foto da receita, escolha uma imagem da galeria ou anexe um PDF (até 10 MB).'}
        </Text>
      )}
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button title={value && !ehPdf ? 'Refazer foto' : 'Tirar foto'} variant="outline" onPress={tirarFoto} disabled={bloqueado} loading={working} />
        </View>
        <View style={styles.flex}>
          <Button title="Galeria" variant="outline" onPress={escolherDaGaleria} disabled={bloqueado} />
        </View>
      </View>
      <Button title={ehPdf ? 'Trocar PDF' : 'Anexar PDF'} variant="outline" onPress={escolherPdf} disabled={bloqueado} />
      {message ? <Notice message={message} /> : null}
      {error ? <Notice message={error} /> : null}
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  hint: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  image: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    backgroundColor: colors.neutralSoft,
  },
  pdf: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ok: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brandDark,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});

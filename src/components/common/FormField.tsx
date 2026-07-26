import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Input } from './Input';

interface FormFieldProps extends React.ComponentProps<typeof Input> {
  name?: string;
  value: string;
  onChangeText: (value: string) => void;
}

export const FormField = ({ name, ...props }: FormFieldProps) => {
  return (
    <View style={styles.field}>
      <Input
        {...props}
        onChangeText={(text) => props.onChangeText(text)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    marginHorizontal: 16,
  }
});

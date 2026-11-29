# typed: strict
# frozen_string_literal: true

# Reads the named fields of a protobuf message as ActiveRecord attributes: an unset field with
# presence is nil, a Timestamp a Time and a repeated scalar an Array. Enums, maps and other messages
# raise ArgumentError, as their attributes need a mapping of their own.
module InputAttributes
  #: (Google::Protobuf::AbstractMessage message, *Symbol names) -> Hash[Symbol, untyped]
  def self.slice(message, *names)
    descriptor = message.class.descriptor
    names.to_h do |name|
      field = descriptor.lookup(name.to_s) #: Google::Protobuf::FieldDescriptor?
      raise ArgumentError, "#{descriptor.name} has no field #{name}" unless field

      [name, value_of(message, field)]
    end
  end

  #: (Google::Protobuf::AbstractMessage, Google::Protobuf::FieldDescriptor) -> untyped
  private_class_method def self.value_of(message, field)
    unless convertible?(field)
      raise ArgumentError, "#{message.class.descriptor.name}.#{field.name} is a #{field.subtype&.name || field.type}"
    end
    return if field.has_presence? && !field.has?(message)

    value = field.get(message)
    case value
    when Google::Protobuf::RepeatedField then value.to_a
    when Google::Protobuf::Timestamp then Time.at(value.seconds, value.nanos, :nsec).in_time_zone
    else value
    end
  end

  #: (Google::Protobuf::FieldDescriptor) -> bool
  private_class_method def self.convertible?(field)
    case field.type
    when :enum then false
    when :message then !field.repeated? && field.subtype&.name == 'google.protobuf.Timestamp'
    else true
    end
  end
end
